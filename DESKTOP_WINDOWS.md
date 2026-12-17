# Como Gerar o Instalador Windows (.exe) — Lumina Worship

Este projeto já está totalmente configurado com **Electron**, **electron-builder** e **detecção nativa de múltiplos monitores** para gerar tanto o instalador tradicional quanto a versão portátil para Windows.

## Pré-requisitos (apenas no computador onde você vai gerar o .exe)
1. **Windows 10 ou 11 (64-bit)**
2. **Node.js 22 ou superior** (baixe gratuitamente em [nodejs.org](https://nodejs.org))

> Depois que os arquivos `.exe` forem gerados, **o computador da igreja NÃO precisa ter Node.js instalado**. Basta executar o instalador ou o portátil!

---

## Passo a Passo (3 comandos)

1. **Baixe ou clone este projeto** em uma pasta do seu computador Windows.
2. Abra o **Prompt de Comando** ou **PowerShell** dentro da pasta do projeto e instale as dependências (apenas na primeira vez):
   ```bash
   npm install
   ```
3. Gere o instalador completo e a versão portátil de uma só vez:
   ```bash
   npm run build:exe
   ```

---

## Onde ficam os executáveis prontos?

Ao concluir, abra a pasta `release/` dentro do projeto. Você encontrará:

- **`Lumina-Worship-Setup-1.0.0.exe`** — Instalador completo em português (cria atalho na Área de Trabalho e no Menu Iniciar).
- **`Lumina-Worship-Portable-1.0.0.exe`** — Versão portátil que abre direto sem instalação (ideal para pendrive).

### Outros comandos úteis
- `npm run build:exe:installer` — Gera apenas o instalador `Setup.exe`.
- `npm run build:exe:portable` — Gera apenas o executável portátil `.exe`.
- `npm run dev` e (em outro terminal) `npm run electron:dev` — Testa o aplicativo desktop em modo de desenvolvimento.

---

## Usando com 2º Monitor (Projetor / Painel de LED)
Ao abrir o **Lumina Worship** instalado no Windows:
1. Conecte o cabo HDMI/DisplayPort do projetor em modo **Estender vídeo** (`Win + P` → *Estender*).
2. Na barra lateral esquerda do operador, o **Monitor 2 (Externo)** já aparecerá detectado e pré-selecionado.
3. Clique em **Projetar no Monitor**: a tela de projeção abrirá automaticamente em tela cheia sem bordas no telão, mantendo o foco do teclado (`↑`/`↓`, `C`, `B`, `L`) livre no painel do operador.
