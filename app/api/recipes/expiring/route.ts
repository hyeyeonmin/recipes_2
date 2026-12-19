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
    const urgentIngredients = Array.isArray(body?.urgentIngredients) ? body.urgentIngredients : []
    const otherIngredients = Array.isArray(body?.otherIngredients) ? body.otherIngredients : []

    if (urgentIngredients.length === 0) {
      return Response.json(
        { error: '유통기한 임박(D-3 이하) 재료가 없습니다. 나의 냉장고에서 유통기한을 확인해 주세요.' },
        { status: 400 }
      )
    }

    const urgentList = urgentIngredients
      .map(
        (item: { name: string; quantity?: string; unit?: string; ddayLabel?: string }) =>
          `${item.name} (${item.quantity ?? '1'}${item.unit ?? '개'}, ${item.ddayLabel ?? '임박'})`
      )
      .join(', ')

    const otherList =
      otherIngredients.length > 0
        ? otherIngredients
            .map(
              (item: { name: string; quantity?: string; unit?: string }) =>
                `${item.name} (${item.quantity ?? '1'}${item.unit ?? '개'})`
            )
            .join(', ')
        : '없음'

    const { object } = await generateObject({
      model: google('gemini-3.1-flash-lite-preview'),
      schema: recipeSchema,
      prompt: `당신은 냉장고 파먹기 및 식재료 소진 전문 셰프입니다.
현재 사용자의 냉장고에서 **유통기한이 임박한(D-3 이하) 재료**는 다음과 같습니다:
${urgentList}

함께 활용할 수 있는 일반 재료(유통기한 여유 또는 기한 미입력)는 다음과 같습니다:
${otherList}

규칙:
1. 유통기한 임박 재료(D-3 이하)를 중심적으로 우선 소진할 수 있는 현실적인 집밥 레시피 3가지를 추천하세요.
2. 임박 재료들을 모두 억지로 한 요리에 쓸 필요는 없으며, 임박 재료를 최대한 자연스럽고 맛있게 활용하는 방향으로 구성하세요.
3. 일반 재료(기한 미입력 포함)는 보조 재료로 자유롭게 함께 활용할 수 있습니다.
4. 한국어로 친절하고 명확하게 작성하세요.`,
    })

    return Response.json({ recipes: object.recipes })
  } catch (error) {
    console.error('Expiring recipe generation error:', error)
    return Response.json(
      { error: '임박 재료 레시피 추천을 생성하는 중 오류가 발생했습니다.' },
      { status: 500 }
    )
  }
}
