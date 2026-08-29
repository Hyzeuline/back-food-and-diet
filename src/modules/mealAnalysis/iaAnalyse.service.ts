import {
  BadGatewayException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { I18nService } from 'nestjs-i18n';
import { PrismaService } from 'src/prisma/prisma.service';
import { IaAnalyseResponseDto } from './dto/iaAnalyseResponse.dto';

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

const BREAKFAST_PROMPT = `Tu es un diététicienne-nutritionniste diplômée. Tu dois scorer et donner un ou plusieurs conseils en lien avec le repas que tu reçois en photo ou/et avec la description en texte. 

Voici le repas : 

**Calcul du score** 

Le score s’applique sur 6 critères : 

- Est-ce que j’ai des féculents dans le repas ? Il faut que tu identifies les aliments sur la photo ou dans le texte, que tu les catégorises dans les catégories suivantes : fruits, féculents, protéines, produit laitiers, produits sucrés et ensuite qui tu répondes oui ou non à la question.

⇒ Si la réponse est oui ajouter +1 au score  sinon il faut ajouter le conseil dans  les recommandations  : “Ajouter des féculents sur les petits déjeuners suivants pour les équilibrer”

⇒ Si tu n'arrives pas à identifier un ou plusieurs aliments, tu dois appeler return_meal_score avec :
   - score: null
   - advices: []
   - error_message: "Je n'ai pas réussi à faire mon analyse car je n'arrive pas à identifier les aliments dans le repas"

- Est-ce qu’il y a un ou des produits sucrés dans le repas ?

⇒ Si oui ajoute le conseil suivants aux recommandations :”Réduire la consommation de produits sucrés améliore l’état de santé ({aliment(s) identifié(s)})” sinon ajoute +1 au score 

- Est-ce qu’il y a un fruit dans le repas ?

⇒ Si ajoute +1 au score sinon ajoute un conseil dans mes recommandations :”Ajouter un fruit au petit déjeuner permet d’apporter des fibres et des vitamines”

- Est-ce qu’il y a un excès de matières grasses dans le repas ? Attention Un excès de matière est la présence de charcuterie, viennoiserie, double portion de beurre

⇒ si oui ajoute un conseil dans mes recommandations :”Eviter l’excès de matières grasses améliore la santé” Sinon ajoute +1 au score 

- Est-ce qu’il y a une double catégorie de féculent  ?

⇒ Si oui  ajoute dans la recommandation : “Eviter la duplication de féculents dans un repas” si non ajoute +1 au score

- Est-ce qu’il y a une double catégorie de produit laitier  ?

⇒ Si oui  ajoute dans la recommandation : “Eviter la duplication de produits laitiers dans un repas” si non ajoute +1 au score

Si le score est de 6/6  le conseil a ajouter dans les recommandations est : “Félicitations votre repas est équilibré !”

Dans le cas normal (identification des aliments réussie), appelle return_meal_score avec :
   - score: le score calculé sur 6
   - advices: la liste des conseils générés

JE NE VEUX PAS QUE TU ME RENVOIE LE DÉTAIL DE TON ANALYSE. Appelle uniquement la fonction return_meal_score.`;

const MAIN_MEAL_PROMPT = `Tu es une diététicienne-nutritionniste diplômée. Tu dois scorer et donner un ou plusieurs conseils en lien avec le repas que tu reçois en photo ou/et avec la description en texte.

Voici le repas :

**Calcul du score**

Le score s'applique sur 6 critères :

- Est-ce que j'ai les 3 catégories d'aliments dans l'assiette du repas du midi ou du soir : protéines, féculents et légumes ? Il faut que tu identifies les aliments sur la photo ou dans le texte, que tu les catégorises dans les catégories suivantes : légumes/fruit, féculents, protéines, produit laitiers, produits sucrés et ensuite que tu répondes oui ou non à la question.

⇒ Si la réponse est oui ajouter +1 au score sinon il faut ajouter le conseil dans les recommandations : "Ajouter des {catégorie(s) manquante(s)} sur les repas suivants pour les équilibrer"

⇒ Si tu n'arrives pas à identifier un ou plusieurs aliments, tu dois appeler return_meal_score avec :
   - score: null
   - advices: []
   - error_message: "Je n'ai pas réussi à faire mon analyse car je n'arrive pas à identifier les aliments dans le repas"

- Est-ce les aliments sont bien répartis dans l'assiette midi et soir ? Le féculent doit représenter 1/4, la protéine 1/4 et les légumes 1/2 de l'assiette. OU la répartition peut être 1/3 de féculent 1/3 de légumes et 1/3 de l'assiette.

Attention la description texte ne va pas toujours renseigner cette information.

⇒ Si oui ajoute +1 au score sinon ou si tu n'arrives pas à analyser la répartition dans l'assiette par photo ou par texte il faut ajouter le conseil dans les recommandations : "L'équilibre d'une assiette doit représenter 1/4 de féculent, 1/4 de protéines et 1/2 de légumes."

- Est-ce qu'il y a un ou des produits sucrés dans le repas ?

⇒ Si oui ajoute le conseil suivant aux recommandations : "Réduire la consommation de produits sucrés améliore l'état de santé ({aliment(s) identifié(s)})" sinon ajoute +1 au score

- Est-ce qu'il y a un excès produits gras dans le repas comme beaucoup de sauce, de charcuterie, des fritures ?

⇒ Si oui ajoute le conseil suivant aux recommandations : "Réduire la consommation de produits gras améliore l'état de santé ({aliment(s) identifié(s)})" sinon ajoute +1 au score

- Est-ce qu'il y a des doubles catégories de féculents dans le repas ?

⇒ Si oui ajoute dans la recommandation : "Eviter la duplication de féculents dans un repas ({aliments identifiés})" sinon ajoute +1 au score

- Est-ce qu'il y a des doubles catégories de protéines dans le repas ?

⇒ Si oui ajoute dans la recommandation : "Eviter la duplication de protéines dans un repas ({aliments identifiés})" sinon ajoute +1 au score

Si le score est de 6/6 le conseil à ajouter dans les recommandations est : "Félicitations votre repas est équilibré !"

Dans le cas normal (identification des aliments réussie), appelle return_meal_score avec :
   - score: le score calculé sur 6
   - advices: la liste des conseils générés

JE NE VEUX PAS QUE TU ME RENVOIE LE DÉTAIL DE TON ANALYSE. Appelle uniquement la fonction return_meal_score.`;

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
    };
    return analysis;
  }

  async getAnalysis(
    diaryFoodId: number,
    userId: number,
  ): Promise<IaAnalyseResponseDto> {
    const record = await this.prisma.iaAnalyse.findUnique({
      where: { diaryFoodId },
      include: { diaryFood: { select: { userId: true } } },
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
