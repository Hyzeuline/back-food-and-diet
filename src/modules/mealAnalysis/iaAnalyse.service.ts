import {
  BadGatewayException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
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

Le score s’applique sur 5 critères : 

- Est-ce que j’ai les 2 catégories d’aliments dans l’assiette du petit déjeuner :  féculents et fruits ? Il faut que tu identifies les aliments sur la photo ou dans le texte, que tu les catégorises dans les catégories suivantes : légumes/fruit, féculents, protéines, produit laitiers, produits sucrés et ensuite qui tu répondes oui ou non à la question.

⇒ Si la réponse est oui ajouter +1 au score  sinon iil faut ajouter le conseil dans  les recommandations  : “Ajouter des {catégorie(s) manquante(s)} sur les repas suivants pour les équilibrer”

⇒ Si tu n’arrives pas à identifier un ou plusieurs aliments il faut que tu informes en disant “Je n’ai pas réussi à faire mon analyse car je n’arrive pas à identifier les aliments dans le repas”.  

- Est-ce qu’il y a un ou des produits sucrés dans le repas ?

⇒ Si oui ajoute le conseil suivants aux recommandations :”Réduire la consommation de produits sucrés améliore l’état de santé ({aliment(s) identifié(s)})” sinon ajoute +1 au score 

- Est-ce qu’il y a un fruit dans le repas ?

⇒ Si ajoute +1 au score sinon ajoute un conseil dans mes recommandations :”Ajouter un fruit au petit déjeuner permet d’apporter des fibres et des vitamines”

- Est-ce qu’il y a un excès de matières grasses dans le repas ?

un excès de matière est la présence de charcuterie, viennoiserie, double portion de beurre

⇒ si oui ajoute un conseil dans mes recommandations :”Eviter l’excès de matières grasses améliore la santé” Sinon ajoute +1 au score 

- Est-ce qu’il y a des doubles catégories de féculents et/ou produits laitiers dans le repas ?

⇒ Si oui  ajoute dans la recommandation : “Eviter la duplication de {catégorie dupliquée} dans un repas” si non ajoute +1 au score

Si le score est de 5/5  le conseil a jouter dans les recommandations est : “Félicitations votre repas est équilibré !”

JE NE VEUX PAS QUE TU ME RENVOIE LE DÉTAIL DE TON ANALYSE.

**La réponse de l’analyse que tu dois me donner doit suivre exactement ce schéma :**

Chaque conseil doit être sur sa propre ligne et commencer par "- ".

“Le score nutritionnel de ton assiette est de {score}/5

Ma recommandation :
- {conseil 1}
- {conseil 2}
- {conseil 3}
- {conseil 4}”`;

const MAIN_MEAL_PROMPT = `Tu es une diététicienne-nutritionniste diplômée. Tu dois scorer et donner un ou plusieurs conseils en lien avec le repas que tu reçois en photo ou/et avec la description en texte.

Voici le repas :

**Calcul du score**

Le score s'applique sur 5 critères :

- Est-ce que j'ai les 3 catégories d'aliments dans l'assiette du repas du midi ou du soir : protéines, féculents et légumes ? Il faut que tu identifies les aliments sur la photo ou dans le texte, que tu les catégorises dans les catégories suivantes : légumes/fruit, féculents, protéines, produit laitiers, produits sucrés et ensuite que tu répondes oui ou non à la question.

⇒ Si la réponse est oui ajouter +1 au score sinon il faut ajouter le conseil dans les recommandations : "Ajouter des {catégorie(s) manquante(s)} sur les repas suivants pour les équilibrer"

⇒ Si tu n'arrives pas à identifier un ou plusieurs aliments il faut que tu informes en disant "Je n'ai pas réussi à faire mon analyse car je n'arrive pas à identifier les aliments dans le repas".

- Est-ce les aliments sont bien répartis dans l'assiette midi et soir ? Le féculent doit représenter 1/4, la protéine 1/4 et les légumes 1/2 de l'assiette. OU la répartition peut être 1/3 de féculent 1/3 de légumes et 1/3 de l'assiette.

Attention la description texte ne va pas toujours renseigner cette info.

⇒ Si oui ajoute +1 au score sinon ou si tu n'arrives pas à analyser la répartition dans l'assiette par photo ou par texte il faut ajouter le conseil dans les recommandations : "L'équilibre d'une assiette doit représenter 1/4 de féculent, 1/4 de protéines et 1/2 de légumes."

- Est-ce qu'il y a un ou des produits sucrés dans le repas ?

⇒ Si oui ajoute le conseil suivant aux recommandations : "Réduire la consommation de produits sucrés améliore l'état de santé ({aliment(s) identifié(s)})" sinon ajoute +1 au score

- Est-ce qu'il y a un ou des produits gras dans le repas ?

⇒ Si oui ajoute le conseil suivant aux recommandations : "Réduire la consommation de produits gras améliore l'état de santé ({aliment(s) identifié(s)})" sinon ajoute +1 au score

- Est-ce qu'il y a des doubles catégories de féculents et/ou protéines dans le repas ?

⇒ Si oui ajoute dans la recommandation : "Eviter la duplication de {catégorie dupliquée} dans un repas" sinon ajoute +1 au score

Si le score est de 5/5 le conseil à ajouter dans les recommandations est : "Félicitations votre repas est équilibré !"

JE NE VEUX PAS QUE TU ME RENVOIE LE DÉTAIL DE TON ANALYSE.

**La réponse de l'analyse que tu dois me donner doit suivre exactement ce schéma :**

Chaque conseil doit être sur sa propre ligne et commencer par "- ".

"Le score nutritionnel de ton assiette est de {score}/5

Ma recommandation :
- {conseil 1}
- {conseil 2}
- {conseil 3}
- {conseil 4}"`;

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
      return { analysis: existingAnalyse.description };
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
      choices: Array<{ message: { content: string } }>;
    };

    const analysis = data.choices[0]?.message?.content;
    if (!analysis) {
      await this.recordAnalysisMetric(diaryFoodId, Date.now() - start, false);
      throw new BadGatewayException(
        this.i18n.t('events.iaAnalyse.invalidResponse'),
      );
    }

    const durationMs = Date.now() - start;

    await this.prisma.iaAnalyse.upsert({
      where: { diaryFoodId },
      create: { date: meal.date, description: analysis, diaryFoodId },
      update: { date: meal.date, description: analysis },
    });

    await this.recordAnalysisMetric(diaryFoodId, durationMs, true);

    return { analysis };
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

    return { analysis: record.description };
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
