# Bomberman — Representação do Mundo (nota técnica)

## Mundo (herdado do projeto original)
- Mundo 2400x1800 px = grade de 60x45 tiles (40 px), dividida em **3x3 = 9 áreas** de 800x600.
- Câmera 800x600 acompanha o jogador. Áreas ativas: a atual + vizinhas a < 120 px da borda (máx. 4).
- Monstros/NPCs em áreas inativas **não são atualizados**; ao cruzar a divisa trocam de área.

## Elementos
- Tiles: parede indestrutível, bloco destrutível (esconde itens), chão.
- Bombas: pavio 2,4 s, chamas em cruz que param em paredes/blocos, reação em cadeia, dano 30.
- Itens: coração (+30 vida) e chama (+1 alcance da bomba, máx. 8).
- Monstros: gosma (patrulha), caçador (A* + foge de bombas, 2 HP), fantasma (A*, atravessa blocos, 2 HP).
- NPCs (aldeões): passeiam, fogem de monstros e bombas; ao encontrá-los dão vida ou alcance. Explodi-los custa -150 pontos.
- Vitória: eliminar os 27 monstros. Derrota: vida chegar a 0.

## IA
**Monstros** — máquina de estados PATRULHA -> PERSEGUIR (A* até o jogador, replanejado a cada 0,5 s) -> FUGA (BFS até célula fora do mapa de perigo).

**Agente que joga (tecla I)** — arquitetura reativa por prioridades com planejamento:
`ESCAPAR > ATACAR > DESVIAR > COLETAR > CAÇAR / ABRIR CAMINHO`
- *Mapa de perigo temporal*: tempo até cada célula ser atingida, incluindo reação em cadeia.
- *Segurança*: antes de soltar uma bomba, simula-a e exige rota de fuga (BFS com restrição de tempo).
- *Coleta*: utilidade = valor / (distância + 3) para corações, chamas e NPCs.
- *Caça*: A* até o monstro mais próximo; blocos custam 6 (são explodidos quando bloqueiam o caminho).
- *Anti-ciclo*: cooldown de ataque no mesmo tile, troca de alvo após 40 s sem abates, destravamento aleatório.
- Tecla **G** mostra o mapa de perigo, o caminho do A* e o estado de cada monstro.

## Resultado de testes (simulação sem interface, 10 partidas, limite 900 s de jogo)
Vitórias 5 · Derrotas 3 · Tempo esgotado 2 · Média de monstros abatidos 20,5/27 (vitórias em ~650–780 s).
Principal causa de derrota: contato com vários monstros em corredores estreitos logo no início.
