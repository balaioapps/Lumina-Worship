# Instalador Windows (.exe) e Auto-Atualização pelo GitHub — Lumina Worship

O projeto já está configurado com **Electron**, **electron-builder**, **electron-updater** e **GitHub Actions** para gerar o instalador na nuvem e atualizar o computador da igreja automaticamente sem precisar enviar novos `.exe` toda vez.

---

## 1. Como publicar atualizações automáticas pelo GitHub (sem compilar no seu PC)

1. Envie o código para o seu **repositório privado no GitHub** (pelo botão GitHub no AI Studio ou `git push`).
2. No GitHub, abra a aba **Actions** → selecione o workflow **Gerar Release Windows (.exe)**.
3. Clique em **Run workflow**, digite o número da nova versão (ex.: `1.1.0`) e confirme.
4. Em poucos minutos, o GitHub gera automaticamente na aba **Releases**:
   - `Lumina-Worship-Setup-1.1.0.exe` (instalador oficial — cria os atalhos **Lumina Worship** e **Emet** na Área de Trabalho e no Menu Iniciar, com auto-atualização)
   - `latest.yml` e `.blockmap` (usados pelo auto-updater para baixar só o que mudou)

*(Você também pode publicar criando uma tag Git, como `git tag v1.1.0 && git push origin v1.1.0`.)*

---

## 2. Como ativar a auto-atualização no computador da igreja (uma única vez)

1. Instale o **`Lumina-Worship-Setup-1.x.x.exe`** no computador da igreja.
2. No GitHub, crie um **Token somente leitura** para o repositório privado:
   - Acesse **Settings** → **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**.
   - Em **Repository access**, selecione **Only select repositories** e escolha o repositório do Lumina Worship.
   - Em **Permissions → Repository permissions**, marque apenas **Contents: Read-only**.
   - Clique em **Generate token** e copie o código gerado (`github_pat_...`).
3. Abra o **Lumina Worship** instalado na igreja, clique em **Atualizações** no canto inferior esquerdo, informe `seu-usuario/seu-repositorio`, cole o token e clique em **Salvar e Verificar**.
   - O token fica salvo **criptografado pelo Windows (DPAPI)** somente naquele computador.
   - A partir daí, sempre que você publicar uma nova Release no GitHub, o aplicativo avisará discretamente na barra lateral e só baixará/reiniciará quando o operador clicar.

---

## 3. Gerando o .exe localmente no Windows (opcional)

Caso queira compilar manualmente no seu computador Windows com Node.js 22+:

1. Abra a pasta do projeto, digite `cmd` na barra de endereço do Explorador de Arquivos e pressione **Enter**.
2. Execute:
   ```cmd
   npm install --legacy-peer-deps
   npm run build:exe
   ```
3. Os executáveis ficarão prontos na pasta **`release/`**.
