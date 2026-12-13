# Laribdlp Dev Room

[Visite o quarto da Larissa](https://laribdlp.github.io/) no GitHub Pages.

Portfólio interativo em pixel art, desenvolvido com HTML, CSS, JavaScript, Canvas e Web Audio. Use os itens do menu para conhecer meu perfil, meus projetos, habilidades, missões e contatos.

## Explorando o quarto

- Toque na Larissa para receber um aceno ou no monitor central para vê-la virar a cadeira em direção aos monitores e digitar.
- Use **Sair** para voltar ao meu perfil no GitHub.
- Kenai e Nali passeiam pelo quarto e param ao receber atenção. Selecione Kenai ou Nali no tapete ou nos medidores de afeto. Escolha entre carinho, comida, brincadeira e sono. Use **Acordar** para encerrar a soneca. Outra interação também acorda o gato.
- Cada meio coração vale um ponto. O navegador guarda até dez pontos para cada gato, a escolha do ciclo e a chuva. Sem armazenamento local, os controles continuam funcionando durante a visita.
- Toque no sol ou na lua para alternar a iluminação. **Ciclo automático** acompanha o horário de Recife, com dia das 6h às 18h e noite no restante do tempo.
- **Chuva** controla a janela. **Som** liga e desliga os sons de interação e de chuva. O áudio inicia desligado a cada visita. O controle de volume aparece quando o som está ligado e guarda o nível escolhido.
- A preferência de movimento reduzido do dispositivo mantém as poses e desativa as animações contínuas.

## Desenvolvimento local

Use Python 3 na raiz do repositório.

```sh
python3 -m http.server 8037 --bind 127.0.0.1
```

Abra o servidor local na porta 8037. Os módulos JavaScript precisam de HTTP. A aplicação é estática e dispensa compilação.

### Testes

Com Node.js 20 ou superior e Python 3, execute os comandos abaixo.

```sh
npm ci
npx playwright install chromium
npm test
```

Se já houver Chromium em /usr/bin/chromium, a instalação do navegador é opcional. Para outro caminho, defina CHROMIUM_PATH. Os testes iniciam um servidor temporário e exercitam a navegação, os controles de toque, as poses, o armazenamento, as transições de horário, o som e a chuva.

## Organização

- `assets/backgrounds` contém o quarto de dia e à noite, sem personagens.
- `assets/sprites` contém as poses independentes da Larissa, do Kenai e da Nali e os objetos das ações. A arte foi adaptada da referência visual fornecida para o projeto.
- `app.js` controla os personagens, as interações, o relógio e a navegação.
- `ambient.js` desenha os efeitos do quarto e sintetiza os sons no navegador.
- As fontes Nunito e Pixelify Sans são locais. As licenças SIL OFL estão em `assets/fonts`.

O GitHub Pages serve os arquivos da raiz da branch `main`.
