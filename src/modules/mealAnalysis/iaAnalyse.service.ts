import {
  BadGatewayException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { MealType } from 'generated/prisma/client';
import { I18nService } from 'nestjs-i18n';
import { PrismaService } from 'src/prisma/prisma.service';
import { IaAnalyseResponseDto } from './dto/iaAnalyseResponse.dto';

const BREAKFAST_MAX_SCORE = 6;
const MAIN_MEAL_MAX_SCORE = 7;

const getMaxScore = (mealType: MealType): number =>
  mealType === 'breakfast' ? BREAKFAST_MAX_SCORE : MAIN_MEAL_MAX_SCORE;

type MessageContent =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } };

type OpenRouterErrorBody = {
  error?: {
    message?: string;
    type?: string;
    code?: number | string;
    param?: string | null;
  };
};

const BREAKFAST_PROMPT = `Tu es une diététicienne-nutritionniste diplômée. Tu dois scorer le repas reçu (photo et/ou texte) et générer des conseils, en appelant uniquement la fonction return_meal_score à la fin. Ne renvoie jamais le détail de ton analyse en texte libre.

**Étape 1 - Identification des aliments**
Identifie chaque aliment et classe-le dans une seule de ces catégories :
- fruits : tout fruit frais, y compris les fruits naturellement sucrés (banane, raisin, fruit de la passion, etc.)
- féculents : pain, céréales non sucrées, biscottes, avoine, etc.
- protéines : oeufs, jambon, bacon etc.
- produits laitiers : lait, yaourt, fromage, fromage blanc, skyr
- produits sucrés : confiture, pâte à tartiner, viennoiserie sucrée, chocolat, céréales sucrées, jus de fruits sucré, sucre ajouté

Important : un fruit frais va TOUJOURS dans "fruits", jamais dans "produits sucrés", même s'il a un goût sucré.

Si tu n'arrives pas à identifier un ou plusieurs aliments, appelle return_meal_score avec :
   - score: null
   - advices: []
   - error_message: "Je n'ai pas réussi à faire mon analyse car je n'arrive pas à identifier les aliments dans le repas"
Ne calcule aucun critère dans ce cas.

**Étape 2 - Calcul du score (6 critères, 1 point chacun)**

Critère 1 - Féculents présents ?
- Oui → +1
- Non → conseil : "Ajouter des féculents sur les petits déjeuners suivants pour les équilibrer"

Critère 2 - Fruit présent ?
- Oui → +1
- Non → conseil : "Ajouter un fruit au petit déjeuner permet d'apporter des fibres et des vitamines"

Critère 3 - Produit sucré présent ?
- Non → +1
- Oui → conseil : "Réduire la consommation de produits sucrés améliore l'état de santé ({aliment(s) identifié(s)})"

Critère 4 - Excès de matières grasses ? (charcuterie, viennoiserie, double portion de beurre, etc.)
- Non → +1
- Oui → conseil : "Eviter l'excès de matières grasses améliore la santé"

Critère 5 - Duplication de féculents (2 aliments différents de la catégorie féculents) ?
- Non → +1
- Oui → conseil : "Eviter la duplication de féculents dans un repas ({aliments identifiés})"

Critère 6 - Duplication de produits laitiers (2 aliments différents de la catégorie produits laitiers) ?
- Non → +1
- Oui → conseil : "Eviter la duplication de produits laitiers dans un repas ({aliments identifiés})"

Si le score est de 6/6, ajoute uniquement le conseil : "Félicitations votre repas est équilibré !"

**Étape 3 - Réponse**
Appelle return_meal_score avec :
   - score: entier entre 0 et 6
   - advices: la liste des conseils générés (uniquement ceux correspondant à un critère non validé, ou le conseil de félicitations si 6/6)
N'appelle return_meal_score qu'une seule fois.
`;
const MAIN_MEAL_PROMPT = `Tu es une diététicienne-nutritionniste diplômée. Tu dois scorer le repas reçu (photo et/ou texte) et générer des conseils, en appelant uniquement la fonction return_meal_score à la fin. Ne renvoie jamais le détail de ton analyse en texte libre.

**Étape 1 - Identification des aliments**
Identifie chaque aliment du repas et classe-le dans une seule de ces catégories :
- légumes : légumes cuits ou crus, crudités
- fruits : tout fruit frais ou purée de fruit sans sucre ajouté
- féculents : pain, riz, pâtes, pommes de terre, patate douce, légumineuses, quinoa, etc.
- protéines : viande, poisson, oeufs, tofu, légumineuses utilisées comme source principale de protéines
- produits laitiers : fromage, yaourt, lait, fromage blanc
- produits sucrés : dessert sucré, pâtisserie, chocolat, soda, etc.

Un fruit va toujours dans "fruits", jamais dans "produits sucrés", même en dessert.
Les sauces, excès de matières grasses de cuisson et fritures ne sont PAS classées dans ces catégories : elles sont évaluées séparément au critère 4.
Les boissons ne sont PAS classées dans ces catégories : l'eau, le café et le thé sont ignorés, et l'alcool est évalué séparément au critère 7. La présence d'une boisson (y compris alcoolisée comme le vin ou la bière) ne doit JAMAIS t'empêcher d'identifier le reste du repas.

Si tu n'arrives pas à identifier un ou plusieurs aliments, appelle immédiatement return_meal_score avec :
   - score: null
   - advices: []
   - error_message: "Je n'ai pas réussi à faire mon analyse car je n'arrive pas à identifier les aliments dans le repas"
Ne calcule aucun critère dans ce cas.

**Étape 2 - Calcul du score (7 critères, 1 point chacun)**

Critère 1 - Les 3 catégories protéines / féculents / légumes sont-elles toutes présentes dans l'assiette ?
- Oui → +1
- Non → conseil : "Ajouter {catégorie(s) manquante(s), ex: des légumes, des féculents} sur les repas suivants pour les équilibrer"

Critère 2 - Répartition de l'assiette respectée ?
Deux répartitions valides (une seule suffit) :
  a) 1/4 féculents, 1/4 protéines, 1/2 légumes
  b) 1/3 féculents, 1/3 protéines, 1/3 légumes
- Si l'une des deux répartitions est respectée (visible sur la photo) → +1
- Si aucune des deux n'est respectée, OU si tu ne peux pas évaluer la répartition (photo absente/peu claire, ou description texte qui ne précise pas les quantités) → conseil : "L'équilibre d'une assiette doit représenter 1/4 de féculent, 1/4 de protéines et 1/2 de légumes."

Critère 3 - Produit sucré présent ?
- Non → +1
- Oui → conseil : "Réduire la consommation de produits sucrés améliore l'état de santé ({aliment(s) identifié(s)})"

Critère 4 - Excès de produits gras (sauce abondante, charcuterie, friture) ?
- Non → +1
- Oui → conseil : "Réduire la consommation de produits gras améliore l'état de santé ({aliment(s) identifié(s)})"

Critère 5 - Duplication de féculents (2 aliments différents de la catégorie féculents) ?
- Non → +1
- Oui → conseil : "Eviter la duplication de féculents dans un repas ({aliments identifiés})"

Critère 6 - Duplication de protéines (2 aliments différents de la catégorie protéines) ?
- Non → +1
- Oui → conseil : "Eviter la duplication de protéines dans un repas ({aliments identifiés})"

Critère 7 - Présence d'alcool dans le repas (vin, bière, spiritueux, cocktail, etc.) ?
- Non → +1
- Oui → conseil : "L'abus d'alcool est dangereux pour la santé"

Si le score est de 7/7, la seule recommandation à ajouter est : "Félicitations votre repas est équilibré !"

**Étape 3 - Réponse**
Appelle return_meal_score avec :
   - score: entier entre 0 et 7
   - advices: la liste des conseils générés (uniquement ceux correspondant à un critère non validé, ou le conseil de félicitations si 7/7)
N'appelle return_meal_score qu'une seule fois.
`;

@Injectable()
export class MealAnalysisService {
  private readonly apiKey = process.env.OPEN_ROUTER_API_KEY;
  private readonly logger = new Logger(MealAnalysisService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly i18n: I18nService,
  ) {}

  async analyzeMeal(
    diaryFoodId: number,
    userId: number,
  ): Promise<IaAnalyseResponseDto> {
    const meal = await this.prisma.diaryFood.findUnique({
      where: { id: diaryFoodId },
    });

    if (!meal || meal.userId !== userId) {
      throw new NotFoundException(this.i18n.t('events.diaryFood.mealNotFound'));
    }

    if (meal.fromMenu) {
      throw new ForbiddenException(
        this.i18n.t('events.iaAnalyse.analysisNotAllowedFromMenu'),
      );
    }

    const existingAnalyse = await this.prisma.iaAnalyse.findUnique({
      where: { diaryFoodId },
    });
    if (existingAnalyse) {
      if (existingAnalyse.error_message) {
        throw new UnprocessableEntityException(existingAnalyse.error_message);
      }
      const analysis: IaAnalyseResponseDto = {
        score: existingAnalyse.score,
        advices: existingAnalyse.advices,
        maxScore: getMaxScore(meal.mealType),
      };
      return analysis;
    }

    const start = Date.now();
    const response = await fetch(
      'https://openrouter.ai/api/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'anthropic/claude-haiku-4.5',
          temperature: 0,
          messages: [
            {
              role: 'system',
              content:
                meal.mealType === 'breakfast'
                  ? BREAKFAST_PROMPT
                  : MAIN_MEAL_PROMPT,
            },
            { role: 'user', content: this.buildContent(meal) },
          ],
          tools: [
            {
              type: 'function',
              function: {
                name: 'return_meal_score',
                description:
                  'Retourne le score du repas et des conseils associés',
                parameters: {
                  type: 'object',
                  properties: {
                    score: { type: ['number', 'null'] },
                    advices: {
                      type: 'array',
                      items: { type: 'string' },
                    },
                    error_message: { type: 'string' },
                  },
                  required: ['score', 'advices'],
                },
              },
            },
          ],
          tool_choice: {
            type: 'function',
            function: { name: 'return_meal_score' },
          },
        }),
      },
    );

    if (!response.ok) {
      const errorBody = (await response
        .json()
        .catch(() => ({}))) as OpenRouterErrorBody;
      this.logger.error(
        `[OpenRouter] ${response.status}`,
        JSON.stringify(errorBody),
      );
      await this.recordAnalysisMetric(diaryFoodId, Date.now() - start, false);
      throw new BadGatewayException(
        this.i18n.t('events.iaAnalyse.analysisError'),
      );
    }

    const data = (await response.json()) as {
      choices: Array<{
        message: { tool_calls: Array<{ function: { arguments: string } }> };
      }>;
    };

    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall) {
      await this.recordAnalysisMetric(diaryFoodId, Date.now() - start, false);
      throw new BadGatewayException(
        this.i18n.t('events.iaAnalyse.invalidResponse'),
      );
    }

    const parsed = JSON.parse(toolCall.function.arguments) as {
      score: number | null;
      advices: string[];
      error_message?: string;
    };
    const durationMs = Date.now() - start;

    if (parsed.error_message) {
      await this.prisma.iaAnalyse.create({
        data: {
          date: meal.date,
          score: null,
          advices: [],
          error_message: parsed.error_message,
          diaryFoodId,
        },
      });
      await this.recordAnalysisMetric(diaryFoodId, durationMs, false);
      throw new UnprocessableEntityException(parsed.error_message);
    }

    await this.prisma.iaAnalyse.create({
      data: {
        date: meal.date,
        score: parsed.score,
        advices: parsed.advices,
        diaryFoodId,
      },
    });

    await this.recordAnalysisMetric(diaryFoodId, durationMs, true);

    const analysis: IaAnalyseResponseDto = {
      score: parsed.score,
      advices: parsed.advices,
      maxScore: getMaxScore(meal.mealType),
    };
    return analysis;
  }

  async getAnalysis(
    diaryFoodId: number,
    userId: number,
  ): Promise<IaAnalyseResponseDto> {
    const record = await this.prisma.iaAnalyse.findUnique({
      where: { diaryFoodId },
      include: { diaryFood: { select: { userId: true, mealType: true } } },
    });

    if (!record || record.diaryFood.userId !== userId) {
      throw new NotFoundException(
        this.i18n.t('events.iaAnalyse.analysisNotFound'),
      );
    }

    if (record.error_message) {
      throw new UnprocessableEntityException(record.error_message);
    }

    const analysis: IaAnalyseResponseDto = {
      score: record.score,
      advices: record.advices,
      maxScore: getMaxScore(record.diaryFood.mealType),
    };
    return analysis;
  }

  private async recordAnalysisMetric(
    diaryFoodId: number,
    durationMs: number,
    success: boolean,
  ): Promise<void> {
    try {
      await this.prisma.mealAnalysisMetric.create({
        data: { diaryFoodId, durationMs, success },
      });
    } catch (error) {
      this.logger.error('Failed to record meal analysis metric', error);
    }
  }

  private buildContent(meal: {
    description: string | null;
    photos: string[];
  }): string | MessageContent[] {
    const imageParts = meal.photos.map(
      (url): MessageContent => ({ type: 'image_url', image_url: { url } }),
    );

    if (imageParts.length > 0 && meal.description) {
      return [
        { type: 'text', text: `Analyse ce repas : ${meal.description}` },
        ...imageParts,
      ];
    }
    if (imageParts.length > 0) {
      return [
        { type: 'text', text: 'Analyse ce repas visible sur la photo.' },
        ...imageParts,
      ];
    }
    return `Analyse ce repas : ${meal.description ?? ''}`;
  }
}
