import Anthropic from '@anthropic-ai/sdk';
import { NextResponse } from 'next/server';

const FALLBACK: Record<string, Array<{title: string; estimatedMinutes: number}>> = {
  trabalho: [
    { title: 'Abrir o arquivo ou documento necessário', estimatedMinutes: 2 },
    { title: 'Escrever os 3 pontos principais em tópicos', estimatedMinutes: 5 },
    { title: 'Revisar e finalizar o conteúdo', estimatedMinutes: 5 },
  ],
  pessoal: [
    { title: 'Separar o que será necessário', estimatedMinutes: 2 },
    { title: 'Executar a parte principal', estimatedMinutes: 10 },
    { title: 'Finalizar e guardar', estimatedMinutes: 3 },
  ],
  saude: [
    { title: 'Separar o que você vai precisar', estimatedMinutes: 2 },
    { title: 'Realizar a ação principal', estimatedMinutes: 10 },
    { title: 'Registrar ou confirmar', estimatedMinutes: 3 },
  ],
  criativo: [
    { title: 'Abrir o projeto ou material', estimatedMinutes: 2 },
    { title: 'Criar um rascunho inicial', estimatedMinutes: 10 },
    { title: 'Revisar e ajustar', estimatedMinutes: 5 },
  ],
};

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({ title: '', category: 'trabalho' }));
  const { title, category } = body;

  try {
    const client = new Anthropic();
    const msg = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 800,
      messages: [{
        role: 'user',
        content: `Especialista em TDAH. Gere 3-5 micro-passos para: "${title}" (${category}). Regras: verbo de ação físico + objeto concreto + 1-10 min. NUNCA "Pensar" ou "Considerar". JSON apenas: {"steps":[{"title":"...","estimatedMinutes":N}]}`,
      }],
    });

    const text = msg.content[0].type === 'text' ? msg.content[0].text : '';
    const data = JSON.parse(text.replace(/```json|```/g, '').trim());
    return NextResponse.json({ steps: data.steps, fromCache: false });
  } catch {
    return NextResponse.json({
      steps: FALLBACK[category as string] ?? FALLBACK.trabalho,
      fromCache: false, fallback: true,
    });
  }
}
