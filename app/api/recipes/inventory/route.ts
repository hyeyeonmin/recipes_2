import { google } from '@ai-sdk/google'
import { generateObject } from 'ai'
import { z } from 'zod'

const recipeSchema = z.object({
  recipes: z.array(
    z.object({
      title: z.string().describe('요리 이름'),
      summary: z.string().describe('한 줄 요리 설명'),
      cookingTime: z.string().describe('예상 조리 시간 (예: 15분)'),
      usedIngredients: z.array(z.string()).describe('냉장고에서 활용한 재료 목록'),
      additionalIngredients: z.array(z.string()).describe('추가로 있으면 좋은 기본 양념/재료'),
      steps: z.array(z.string()).describe('단계별 조리 순서'),
    })
  ),
})

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const ingredients = Array.isArray(body?.ingredients) ? body.ingredients : []

    if (ingredients.length === 0) {
      return Response.json(
        { error: '냉장고에 등록된 재료가 없습니다. 먼저 재료를 추가해 주세요.' },
        { status: 400 }
      )
    }

    const ingredientList = ingredients
      .map((item: { name: string; quantity?: string; unit?: string }) =>
        `${item.name} (${item.quantity ?? '1'}${item.unit ?? '개'})`
      )
      .join(', ')

    const { object } = await generateObject({
      model: google('gemini-3.1-flash-lite-preview'),
      schema: recipeSchema,
      prompt: `당신은 냉장고 파먹기 전문 셰프입니다.
현재 사용자의 냉장고에 있는 재료는 다음과 같습니다:
${ingredientList}

규칙:
1. 유통기한은 고려하지 마세요.
2. 위 재료들을 모두 억지로 사용할 필요는 없으며, 보유한 재료를 최대한 자연스럽고 맛있게 활용할 수 있는 현실적인 집밥 레시피 3가지를 추천하세요.
3. 한국어로 친절하고 명확하게 작성하세요.`,
    })

    return Response.json({ recipes: object.recipes })
  } catch (error) {
    console.error('Inventory recipe generation error:', error)
    return Response.json(
      { error: '레시피 추천을 생성하는 중 오류가 발생했습니다. API 키 설정을 확인해 주세요.' },
      { status: 500 }
    )
  }
}
