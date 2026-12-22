import type { EmetCrossRef } from './emetDataLoader';

/**
 * Real bidirectional AT <-> NT biblical citations, synoptic parallels, and echoes
 * synced from https://github.com/balaioapps/Emet (BiblicalCitationsCatalog.kt @ 679387b6).
 */
const CAT_OT_TO_NT = 'Cumprimento / Citação no NT';
const CAT_NT_FROM_OT = 'Citação Direta do AT';
const CAT_SYNOPTIC = 'Paralelo Sinótico';
const CAT_ECHO = 'Eco Bíblico AT ↔ NT';

type CitationTuple = readonly [
  sourceBook: number,
  sourceChapter: number,
  sourceVerse: number,
  targetBook: number,
  targetChapter: number,
  targetVerse: number,
  forwardCategory: string,
  reverseCategory: string,
  note: string,
];

const CITATION_PAIRS: readonly CitationTuple[] = [
  [1, 1, 1, 43, 1, 1, CAT_ECHO, CAT_ECHO, "No princípio: a criação em Gênesis ecoada no prólogo do Verbo eterno em João."],
  [1, 1, 3, 47, 4, 6, CAT_OT_TO_NT, CAT_NT_FROM_OT, "O Deus que disse 'Haja luz' fez resplandecer a luz do conhecimento da glória de Cristo."],
  [1, 1, 27, 40, 19, 4, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Jesus cita Gênesis 1:27 sobre a criação homem e mulher ao ensinar acerca do matrimônio."],
  [1, 2, 2, 58, 4, 4, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Hebreus cita o repouso divino no sétimo dia como fundamento do descanso pactual."],
  [1, 2, 7, 46, 15, 45, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Paulo contrasta o primeiro Adão (alma vivente) com o último Adão (Espírito vivificante)."],
  [1, 2, 24, 40, 19, 5, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Jesus cita a união de uma só carne no casamento."],
  [1, 2, 24, 49, 5, 31, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Paulo aplica Gênesis 2:24 ao grande mistério da união entre Cristo e a Igreja."],
  [1, 3, 15, 45, 16, 20, CAT_ECHO, CAT_ECHO, "O protoevangelho da vitória sobre a serpente ecoado na promessa de esmagar Satanás."],
  [1, 12, 3, 48, 3, 8, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Paulo cita a promessa de bênção a todas as nações em Abraão como o evangelho pré-anunciado."],
  [1, 15, 6, 45, 4, 3, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Paulo cita a fé de Abraão imputada para justiça como pilar da justificação pela fé."],
  [1, 15, 6, 48, 3, 6, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Gálatas cita Abraão crendo em Deus para mostrar que os da fé são filhos de Abraão."],
  [1, 15, 6, 59, 2, 23, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Tiago cita Gênesis 15:6 mostrando a fé genuína confirmada pelas obras."],
  [1, 17, 5, 45, 4, 17, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Paulo cita 'Por pai de muitas nações te constituí'."],
  [1, 21, 12, 45, 9, 7, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Paulo cita 'Em Isaque será chamada a tua descendência'."],
  [1, 22, 18, 44, 3, 25, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Pedro cita a promessa à descendência de Abraão em seu sermão no templo."],
  [2, 3, 6, 40, 22, 32, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Jesus cita a sarça ardente ('Deus de Abraão, Isaque e Jacó') como prova da ressurreição."],
  [2, 3, 6, 41, 12, 26, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Marcos registra Jesus citando Êxodo 3:6 diante dos saduceus."],
  [2, 9, 16, 45, 9, 17, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Paulo cita a declaração de Deus a Faraó sobre a manifestação do seu poder."],
  [2, 12, 46, 43, 19, 36, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Nenhum osso do cordeiro pascal quebrado cumpre-se em Cristo na cruz."],
  [2, 19, 6, 60, 2, 9, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Pedro aplica 'reino de sacerdotes e nação santa' ao povo da Nova Aliança."],
  [2, 20, 12, 49, 6, 2, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Paulo cita o quinto mandamento ('Honra a teu pai e a tua mãe') como o primeiro com promessa."],
  [2, 20, 13, 40, 5, 21, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Jesus retoma 'Não matarás' aprofundando o mandamento ao coração no Sermão do Monte."],
  [2, 20, 14, 40, 5, 27, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Jesus cita 'Não adulterarás' tratando da pureza interior."],
  [2, 24, 8, 58, 9, 20, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Hebreus cita 'Eis o sangue da aliança que Deus ordenou para vós'."],
  [2, 33, 19, 45, 9, 15, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Paulo cita 'Terei misericórdia de quem me aprouver ter misericórdia'."],
  [3, 11, 44, 60, 1, 16, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Pedro cita o chamado à santidade: 'Sede santos, porque eu sou santo'."],
  [3, 18, 5, 45, 10, 5, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Paulo cita Levítico 18:5 sobre a justiça que procede da Lei."],
  [3, 19, 18, 40, 22, 39, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Jesus cita 'Amarás o teu próximo como a ti mesmo' como o segundo grande mandamento."],
  [3, 19, 18, 45, 13, 9, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Paulo resume todos os mandamentos interpessoais no amor ao próximo."],
  [3, 19, 18, 48, 5, 14, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Gálatas afirma que toda a Lei se cumpre em 'Amarás o teu próximo como a ti mesmo'."],
  [3, 19, 18, 59, 2, 8, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Tiago chama Levítico 19:18 de 'lei régia segundo a Escritura'."],
  [4, 21, 9, 43, 3, 14, CAT_ECHO, CAT_ECHO, "A serpente levantada no deserto tipifica a elevação do Filho do Homem na cruz."],
  [5, 6, 4, 41, 12, 29, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Jesus cita o Shemá ('Ouve, ó Israel, o Senhor nosso Deus é o único Senhor')."],
  [5, 6, 5, 40, 22, 37, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Jesus proclama o maior mandamento: amar a Deus de todo o coração, alma e entendimento."],
  [5, 6, 13, 40, 4, 10, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Jesus vence a terceira tentação citando 'Ao Senhor, teu Deus, adorarás, e só a ele servirás'."],
  [5, 6, 16, 40, 4, 7, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Jesus responde à segunda tentação citando 'Não tentarás o Senhor, teu Deus'."],
  [5, 8, 3, 40, 4, 4, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Jesus responde à primeira tentação citando 'Nem só de pão viverá o homem'."],
  [5, 8, 3, 42, 4, 4, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Lucas registra Jesus citando Deuteronômio 8:3 na tentação no deserto."],
  [5, 18, 15, 44, 3, 22, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Pedro aplica a promessa do Profeta semelhante a Moisés a Jesus Cristo."],
  [5, 18, 15, 44, 7, 37, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Estêvão recorda a profecia de Moisés sobre o Profeta que Deus suscitaria."],
  [5, 21, 23, 48, 3, 13, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Paulo cita 'Maldito todo aquele que for pendurado em madeiro' explicando a redenção na cruz."],
  [5, 25, 4, 46, 9, 9, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Paulo cita 'Não atarás a boca ao boi quando pisa o trigo' sobre o sustento ministerial."],
  [5, 25, 4, 54, 5, 18, CAT_OT_TO_NT, CAT_NT_FROM_OT, "1 Timóteo cita Deuteronômio 25:4 junto às palavras de Jesus sobre o obreiro digno."],
  [5, 30, 14, 45, 10, 8, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Paulo cita 'A palavra está perto de ti, na tua boca e no teu coração' sobre a palavra da fé."],
  [5, 32, 35, 45, 12, 19, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Paulo cita 'A mim pertence a vingança; eu retribuirei, diz o Senhor'."],
  [5, 32, 35, 58, 10, 30, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Hebreus cita Deuteronômio 32:35 alertando sobre a seriedade do juízo divino."],
  [10, 7, 14, 58, 1, 5, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Hebreus cita a aliança davídica ('Eu lhe serei Pai, e ele me será Filho') aplicada a Cristo."],
  [19, 2, 1, 44, 4, 25, CAT_OT_TO_NT, CAT_NT_FROM_OT, "A igreja em Jerusalém ora citando o Salmo 2:1-2 diante da perseguição."],
  [19, 2, 7, 44, 13, 33, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Paulo cita 'Tu és meu Filho, eu hoje te gerei' em referência à ressurreição de Jesus."],
  [19, 2, 7, 58, 1, 5, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Hebreus cita o Salmo 2:7 para demonstrar a supremacia do Filho sobre os anjos."],
  [19, 2, 7, 58, 5, 5, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Hebreus cita o Salmo 2:7 sobre a designação divina de Cristo como Sumo Sacerdote."],
  [19, 8, 2, 40, 21, 16, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Jesus cita 'Da boca de pequeninos e crianças de peito tiraste perfeito louvor'."],
  [19, 8, 4, 58, 2, 6, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Hebreus cita o Salmo 8:4-6 mostrando todas as coisas sujeitas a Cristo."],
  [19, 8, 6, 46, 15, 27, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Paulo cita 'Todas as coisas sujeitou debaixo dos seus pés'."],
  [19, 14, 1, 45, 3, 10, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Paulo cita o Salmo 14 na cadeia sobre a universalidade do pecado ('Não há justo, nem um sequer')."],
  [19, 16, 10, 44, 2, 27, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Pedro no Pentecostes cita o Salmo 16:10 como profecia da ressurreição de Cristo."],
  [19, 16, 10, 44, 13, 35, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Paulo em Antioquia cita 'Não permitirás que o teu Santo veja corrupção'."],
  [19, 19, 4, 45, 10, 18, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Paulo cita o Salmo 19:4 sobre o alcance universal da proclamação do Evangelho."],
  [19, 22, 1, 40, 27, 46, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Jesus na cruz clama com as palavras iniciais do Salmo 22: 'Deus meu, Deus meu, por que me desamparaste?'."],
  [19, 22, 1, 41, 15, 34, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Marcos registra o clamor de Cristo na cruz citando o Salmo 22:1."],
  [19, 22, 18, 43, 19, 24, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Os soldados lançam sortes sobre a túnica de Jesus cumprindo o Salmo 22:18."],
  [19, 22, 22, 58, 2, 12, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Hebreus cita 'A meus irmãos declararei o teu nome' mostrando Cristo unido aos seus irmãos."],
  [19, 23, 1, 43, 10, 11, CAT_ECHO, CAT_ECHO, "O Senhor como Pastor no Salmo 23 cumpre-se plenamente em Jesus, o Bom Pastor."],
  [19, 24, 1, 46, 10, 26, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Paulo cita 'Do Senhor é a terra e a sua plenitude'."],
  [19, 31, 5, 42, 23, 46, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Últimas palavras de Jesus na cruz: 'Pai, nas tuas mãos entrego o meu espírito'."],
  [19, 32, 1, 45, 4, 7, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Paulo cita Davi sobre a bem-aventurança do perdão e da justiça sem obras."],
  [19, 34, 20, 43, 19, 36, CAT_OT_TO_NT, CAT_NT_FROM_OT, "'Nenhum dos seus ossos será quebrado' cumpre-se na crucificação de Jesus."],
  [19, 40, 6, 58, 10, 5, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Hebreus cita o Salmo 40:6-8 mostrando a obediência voluntária de Cristo superior aos sacrifícios."],
  [19, 41, 9, 43, 13, 18, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Jesus cita 'Aquele que come do meu pão levantou contra mim seu calcanhar'."],
  [19, 45, 6, 58, 1, 8, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Hebreus cita 'O teu trono, ó Deus, é para todo o sempre' dirigindo-se diretamente ao Filho."],
  [19, 68, 18, 49, 4, 8, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Paulo cita a ascensão vitoriosa de Cristo que concedeu dons aos homens."],
  [19, 69, 9, 43, 2, 17, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Os discípulos lembram 'O zelo da tua casa me consumirá' na purificação do templo."],
  [19, 69, 9, 45, 15, 3, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Paulo cita a segunda metade do Salmo 69:9 ('As injúrias dos que te ultrajavam caíram sobre mim')."],
  [19, 78, 2, 40, 13, 35, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Mateus cita 'Abrirei em parábolas a minha boca' sobre o ensino de Jesus."],
  [19, 91, 11, 40, 4, 6, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Passagem citada na tentação no pináculo do templo."],
  [19, 95, 7, 58, 3, 7, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Hebreus cita 'Hoje, se ouvirdes a sua voz, não endureçais o vosso coração'."],
  [19, 102, 25, 58, 1, 10, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Hebreus aplica o Salmo 102:25-27 ao Filho como Criador eterno e imutável."],
  [19, 110, 1, 40, 22, 44, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Jesus cita o Salmo 110:1 ('Disse o Senhor ao meu Senhor: Assenta-te à minha direita')."],
  [19, 110, 1, 44, 2, 34, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Pedro no Pentecostes cita o Salmo 110:1 provando a entronização celestial de Jesus."],
  [19, 110, 1, 58, 1, 13, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Hebreus encerra a cadeia cristológica do cap. 1 citando o Salmo 110:1."],
  [19, 110, 4, 58, 5, 6, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Hebreus cita 'Tu és sacerdote para sempre, segundo a ordem de Melquisedeque'."],
  [19, 110, 4, 58, 7, 17, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Hebreus desenvolve o sacerdócio eterno de Cristo segundo Melquisedeque."],
  [19, 118, 22, 40, 21, 42, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Jesus cita 'A pedra que os construtores rejeitaram, essa veio a ser a principal pedra angular'."],
  [19, 118, 22, 44, 4, 11, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Pedro proclama diante do Sinédrio que Jesus é a pedra angular rejeitada."],
  [19, 118, 22, 60, 2, 7, CAT_OT_TO_NT, CAT_NT_FROM_OT, "1 Pedro cita o Salmo 118:22 sobre Cristo, a pedra viva e angular."],
  [19, 118, 26, 40, 21, 9, CAT_OT_TO_NT, CAT_NT_FROM_OT, "A multidão na entrada triunfal aclama: 'Bendito o que vem em nome do Senhor!'."],
  [20, 3, 11, 58, 12, 5, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Hebreus cita Provérbios 3:11-12 sobre a disciplina amorosa do Pai."],
  [20, 3, 34, 59, 4, 6, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Tiago cita 'Deus resiste aos soberbos, mas dá graça aos humildes'."],
  [20, 3, 34, 60, 5, 5, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Pedro cita Provérbios 3:34 exortando todos a se revestirem de humildade."],
  [20, 25, 21, 45, 12, 20, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Paulo cita Provérbios 25:21-22 sobre vencer o mal com o bem ao inimigo."],
  [23, 6, 9, 40, 13, 14, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Jesus cita Isaías 6:9-10 explicando o propósito das parábolas."],
  [23, 6, 10, 43, 12, 40, CAT_OT_TO_NT, CAT_NT_FROM_OT, "João cita Isaías 6:10 diante da incredulidade mesmo após tantos sinais."],
  [23, 7, 14, 40, 1, 23, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Mateus cita a profecia do nascimento virginal de Emanuel ('Deus conosco')."],
  [23, 9, 1, 40, 4, 15, CAT_OT_TO_NT, CAT_NT_FROM_OT, "O ministério de Jesus na Galileia cumpre a luz anunciada em Isaías 9:1-2."],
  [23, 28, 16, 45, 9, 33, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Paulo cita a pedra angular em Sião: quem nela crer não será confundido."],
  [23, 28, 16, 60, 2, 6, CAT_OT_TO_NT, CAT_NT_FROM_OT, "1 Pedro cita Isaías 28:16 apresentando Cristo como pedra eleita e preciosa."],
  [23, 29, 13, 40, 15, 8, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Jesus cita Isaías 29:13 contra a adoração apenas de lábios."],
  [23, 40, 3, 40, 3, 3, CAT_OT_TO_NT, CAT_NT_FROM_OT, "João Batista é a voz que clama no deserto preparando o caminho do Senhor."],
  [23, 40, 3, 43, 1, 23, CAT_OT_TO_NT, CAT_NT_FROM_OT, "João Batista identifica a si mesmo com as palavras de Isaías 40:3."],
  [23, 40, 6, 60, 1, 24, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Pedro cita Isaías 40:6-8 contrastando a fragilidade humana com a Palavra eterna."],
  [23, 42, 1, 40, 12, 18, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Mateus cita o primeiro cântico do Servo ('Eis o meu servo que escolhi')."],
  [23, 45, 23, 45, 14, 11, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Paulo cita 'Diante de mim se dobrará todo joelho' (também ecoado em Fp 2:10)."],
  [23, 52, 7, 45, 10, 15, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Paulo cita 'Quão formosos são os pés dos que anunciam coisas boas!'."],
  [23, 53, 1, 43, 12, 38, CAT_OT_TO_NT, CAT_NT_FROM_OT, "João cita 'Senhor, quem creu em nossa pregação?'."],
  [23, 53, 1, 45, 10, 16, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Paulo cita Isaías 53:1 mostrando que a fé vem pelo ouvir a palavra de Cristo."],
  [23, 53, 4, 40, 8, 17, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Mateus aplica Isaías 53:4 às curas de Jesus: 'Ele mesmo tomou as nossas enfermidades'."],
  [23, 53, 5, 60, 2, 24, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Pedro cita o Servo Sofredor: 'Pelas suas chagas fostes sarados'."],
  [23, 53, 7, 44, 8, 32, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Filipe anuncia Jesus ao eunuco etíope a partir de Isaías 53:7-8."],
  [23, 53, 12, 42, 22, 37, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Jesus declara que nele se cumpre: 'E foi contado com os malfeitores'."],
  [23, 56, 7, 40, 21, 13, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Jesus purifica o templo citando 'A minha casa será chamada casa de oração'."],
  [23, 61, 1, 42, 4, 18, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Jesus lê Isaías 61:1-2 na sinagoga de Nazaré e declara: 'Hoje se cumpriu esta Escritura'."],
  [24, 31, 15, 40, 2, 18, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Mateus cita o pranto de Raquel em Ramá."],
  [24, 31, 31, 58, 8, 8, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Hebreus cita integralmente a promessa da Nova Aliança de Jeremias 31:31-34."],
  [24, 31, 33, 58, 10, 16, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Hebreus reafirma a lei gravada no coração e o perdão definitivo na Nova Aliança."],
  [27, 7, 13, 40, 26, 64, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Jesus aplica a si mesmo a visão do Filho do Homem vindo sobre as nuvens do céu."],
  [28, 6, 6, 40, 9, 13, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Jesus cita Oséias 6:6 ('Misericórdia quero, e não holocaustos')."],
  [28, 11, 1, 40, 2, 15, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Mateus cita 'Do Egito chamei o meu Filho'."],
  [28, 13, 14, 46, 15, 55, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Paulo cita o brado de vitória sobre a morte: 'Onde está, ó morte, o teu aguilhão?'."],
  [29, 2, 28, 44, 2, 17, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Pedro no Pentecostes anuncia o cumprimento do derramamento do Espírito profetizado por Joel."],
  [29, 2, 32, 45, 10, 13, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Paulo cita 'Todo aquele que invocar o nome do Senhor será salvo'."],
  [30, 9, 11, 44, 15, 16, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Tiago no Concílio de Jerusalém cita Amós 9:11-12 sobre a inclusão dos gentios."],
  [33, 5, 2, 40, 2, 6, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Mateus cita Miqueias 5:2 apontando Belém como local do nascimento do Messias."],
  [35, 2, 4, 45, 1, 17, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Paulo cita Habacuque 2:4 ('O justo viverá por fé') como tese central de Romanos."],
  [35, 2, 4, 48, 3, 11, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Gálatas cita Habacuque 2:4 provando que ninguém é justificado pela Lei."],
  [35, 2, 4, 58, 10, 38, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Hebreus cita Habacuque 2:4 exortando à perseverança na fé."],
  [38, 9, 9, 40, 21, 5, CAT_OT_TO_NT, CAT_NT_FROM_OT, "A entrada triunfal de Jesus em Jerusalém cumpre Zacarias 9:9."],
  [38, 9, 9, 43, 12, 15, CAT_OT_TO_NT, CAT_NT_FROM_OT, "João registra o cumprimento de Zacarias 9:9 na entrada triunfal."],
  [38, 12, 10, 43, 19, 37, CAT_OT_TO_NT, CAT_NT_FROM_OT, "João cita 'Olharão para aquele a quem traspassaram' diante do lado ferido de Jesus."],
  [38, 12, 10, 66, 1, 7, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Apocalipse ecoa Zacarias 12:10 sobre a volta visível de Cristo."],
  [38, 13, 7, 40, 26, 31, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Jesus cita 'Ferirei o pastor, e as ovelhas do rebanho ficarão dispersas'."],
  [39, 3, 1, 40, 11, 10, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Jesus cita Malaquias 3:1 sobre o mensageiro que prepara o caminho (João Batista)."],
  [39, 3, 1, 41, 1, 2, CAT_OT_TO_NT, CAT_NT_FROM_OT, "Marcos abre o Evangelho citando Malaquias 3:1 e Isaías 40:3."],
  [40, 3, 16, 41, 1, 10, CAT_SYNOPTIC, CAT_SYNOPTIC, "Batismo de Jesus e descida do Espírito Santo como pomba."],
  [40, 3, 16, 42, 3, 21, CAT_SYNOPTIC, CAT_SYNOPTIC, "Relato de Lucas sobre o batismo de Jesus e o céu aberto em oração."],
  [40, 3, 17, 41, 1, 11, CAT_SYNOPTIC, CAT_SYNOPTIC, "Voz do Pai no batismo: 'Tu és o meu Filho amado, em ti me comprazo'."],
  [40, 4, 1, 41, 1, 12, CAT_SYNOPTIC, CAT_SYNOPTIC, "Tentação de Jesus no deserto conduzido pelo Espírito."],
  [40, 4, 1, 42, 4, 1, CAT_SYNOPTIC, CAT_SYNOPTIC, "Relato paralelo da tentação de Jesus no deserto em Lucas."],
  [40, 5, 3, 42, 6, 20, CAT_SYNOPTIC, CAT_SYNOPTIC, "As Bem-Aventuranças no Sermão do Monte e no Sermão da Planície."],
  [40, 6, 9, 42, 11, 2, CAT_SYNOPTIC, CAT_SYNOPTIC, "A Oração do Pai Nosso ensinada por Jesus."],
  [40, 13, 3, 41, 4, 3, CAT_SYNOPTIC, CAT_SYNOPTIC, "Parábola do Semeador em Mateus e Marcos."],
  [40, 13, 3, 42, 8, 5, CAT_SYNOPTIC, CAT_SYNOPTIC, "Parábola do Semeador em Mateus e Lucas."],
  [40, 14, 19, 41, 6, 41, CAT_SYNOPTIC, CAT_SYNOPTIC, "Multiplicação dos cinco pães e dois peixes."],
  [40, 14, 19, 43, 6, 11, CAT_SYNOPTIC, CAT_SYNOPTIC, "Relato de João sobre a multiplicação dos pães que prepara o discurso do Pão da Vida."],
  [40, 16, 16, 41, 8, 29, CAT_SYNOPTIC, CAT_SYNOPTIC, "Confissão messiânica de Pedro em Cesareia de Filipe."],
  [40, 16, 16, 42, 9, 20, CAT_SYNOPTIC, CAT_SYNOPTIC, "Relato de Lucas da confissão de Pedro ('O Cristo de Deus')."],
  [40, 16, 24, 41, 8, 34, CAT_SYNOPTIC, CAT_SYNOPTIC, "Chamado ao discipulado: negar-se a si mesmo, tomar a cruz e seguir a Cristo."],
  [40, 16, 24, 42, 9, 23, CAT_SYNOPTIC, CAT_SYNOPTIC, "Lucas acrescenta 'cada dia' ao tomar a cruz e seguir a Jesus."],
  [40, 17, 2, 41, 9, 2, CAT_SYNOPTIC, CAT_SYNOPTIC, "Transfiguração de Jesus no monte diante de Pedro, Tiago e João."],
  [40, 17, 2, 42, 9, 29, CAT_SYNOPTIC, CAT_SYNOPTIC, "Lucas destaca que Jesus foi transfigurado enquanto orava."],
  [40, 22, 37, 41, 12, 30, CAT_SYNOPTIC, CAT_SYNOPTIC, "O grande mandamento do amor a Deus."],
  [40, 22, 37, 42, 10, 27, CAT_SYNOPTIC, CAT_SYNOPTIC, "O resumo da Lei em Lucas antes da parábola do Bom Samaritano."],
  [40, 26, 26, 41, 14, 22, CAT_SYNOPTIC, CAT_SYNOPTIC, "Instituição da Ceia do Senhor: o pão partido."],
  [40, 26, 26, 42, 22, 19, CAT_SYNOPTIC, CAT_SYNOPTIC, "Relato de Lucas da Ceia do Senhor ('Fazei isto em memória de mim')."],
  [40, 26, 26, 46, 11, 23, CAT_SYNOPTIC, CAT_SYNOPTIC, "Tradição apostólica da Ceia do Senhor registrada por Paulo."],
  [40, 26, 28, 42, 22, 20, CAT_SYNOPTIC, CAT_SYNOPTIC, "O cálice da Nova Aliança no sangue de Cristo."],
  [40, 26, 39, 41, 14, 36, CAT_SYNOPTIC, CAT_SYNOPTIC, "Oração de Jesus no Getsêmani ('Aba, Pai... não o que eu quero, mas o que tu queres')."],
  [40, 26, 39, 42, 22, 42, CAT_SYNOPTIC, CAT_SYNOPTIC, "Oração de submissão de Jesus no monte das Oliveiras em Lucas."],
  [40, 28, 6, 41, 16, 6, CAT_SYNOPTIC, CAT_SYNOPTIC, "Anúncio angelical da ressurreição: 'Ele não está aqui; ressuscitou!'."],
  [40, 28, 6, 42, 24, 6, CAT_SYNOPTIC, CAT_SYNOPTIC, "Anúncio da ressurreição às mulheres junto ao túmulo vazio em Lucas."],
  [40, 28, 19, 41, 16, 15, CAT_SYNOPTIC, CAT_SYNOPTIC, "A Grande Comissão de pregar o Evangelho a todas as nações."],
  [40, 28, 19, 44, 1, 8, CAT_SYNOPTIC, CAT_SYNOPTIC, "A missão universal em Mateus 28:19 e a promessa do poder do Espírito em Atos 1:8."],
];

let cachedIndex: Map<string, EmetCrossRef[]> | null = null;

function getCitationIndex(): Map<string, EmetCrossRef[]> {
  if (cachedIndex) return cachedIndex;
  const map = new Map<string, EmetCrossRef[]>();
  const register = (
    fromBook: number,
    fromChapter: number,
    fromVerse: number,
    toBook: number,
    toChapter: number,
    toVerse: number,
    theme: string,
    previewText: string
  ) => {
    const key = fromBook + ":" + fromChapter + ":" + fromVerse;
    let list = map.get(key);
    if (!list) {
      list = [];
      map.set(key, list);
    }
    if (!list.some((r) => r.toBook === toBook && r.toChapter === toChapter && r.toVerse === toVerse)) {
      list.push({ fromBook, fromChapter, fromVerse, toBook, toChapter, toVerse, theme, previewText });
    }
  };

  for (const [sb, sc, sv, tb, tc, tv, fwd, rev, note] of CITATION_PAIRS) {
    register(sb, sc, sv, tb, tc, tv, fwd, note);
    register(tb, tc, tv, sb, sc, sv, rev, note);
  }
  cachedIndex = map;
  return map;
}

export function findBiblicalCitationsForVerse(
  bookId: number,
  chapter: number,
  verse: number
): EmetCrossRef[] {
  return getCitationIndex().get(`${bookId}:${chapter}:${verse}`) ?? [];
}

export const BIBLICAL_CITATIONS_PAIR_COUNT = CITATION_PAIRS.length;
