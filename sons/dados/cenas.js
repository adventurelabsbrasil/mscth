// textos e cores de cada cena, na ordem do mais agudo ao mais grave
const c_=(id,nome,sub,cor,nota,peso)=>({id,nome,sub,cor,nota,peso});
const CENAS={
floresta:{aba:'Floresta',titulo:'Amanhecer em Tauary',sub:'Dois minutos de floresta no Amazonas',credito:'Gravação de Felix Blume, CC0',link:'https://freesound.org/people/felix.blume/sounds/408048/',canais:[
 c_('chocalho','Chocalho','provável inseto','#e0b04a','Rajadas muito agudas, de 9 a 17 mil hertz. Muitos adultos já não escutam a parte de cima. Bicho não identificado.',1.1),
 c_('varredura','Zíper','não identificado','#f071b4','Um risco que sobe depressa de 7,7 a 10,6 mil hertz. Entra depois de um minuto e repete a cada dois segundos, muito regular.'),
 c_('fio','Fio','provável inseto','#8fd160','Uma nota só, fina e quase parada, perto de 7,9 mil hertz.'),
 c_('parede','Parede de insetos','coro contínuo','#a9b957','O som mais constante da gravação. É aquele chiado que a gente deixa de notar, e que ocupa toda a faixa de 5 a 7,6 mil hertz.'),
 c_('cordas','Cordas','provável coro de insetos','#3fcfbd','Várias notas longas e paralelas que sobem e descem devagar, como cordas sendo afinadas.'),
 c_('pios','Pios miúdos','não identificado','#62b8f2','Pios curtos e espalhados, em alturas um pouco diferentes. Deve haver mais de um bicho neste canal.'),
 c_('ponto','Gota','não identificado','#ff7d55','Um toque curto, sempre na mesma altura, mais ou menos a cada segundo. Funciona como o relógio desta floresta.'),
 c_('descida','Assobio que cai','não identificado','#a98bf5','Começa agudo e despenca em meio segundo, de 4,2 para 2,2 mil hertz. No desenho parece uma vírgula.',1.15),
 c_('pulsos','Toques em série','vários, não identificados','#4fd488','Sequências de cinco a nove toques iguais. Aparecem em três alturas que se revezam, sinal de vários indivíduos respondendo.',1.1),
 c_('zumbido','Zumbido','aparece uma vez','#cf9a72','Um bloco de zumbido aos 5 segundos. Só acontece uma vez neste trecho.'),
 c_('arco','Arco distante','não identificado','#93a8e6','Um chamado fraco, que sobe e desce de leve. Quase some na mistura: vale ouvir sozinho.'),
 c_('vissia','Vissiá','<em>Rhytipterna simplex</em>','#ff6464','Uma subida acelerada de três segundos, a cada 15 a 25 segundos. Identificado por programa (BirdNET), com confiança de até 0,87.'),
 c_('tucano','Tucano','<em>Ramphastos tucanus</em>','#ffb02e','Tucano-de-papo-branco. Entra aos 56 segundos. As linhas empilhadas são harmônicos da mesma voz. O BirdNET deu 0,99 de confiança.',1.35),
 c_('fundo','Fundo da mata','todo o resto','#8fb0ac','O que sobrou depois de separar os outros 13: aves distantes, folhas, o ar do lugar e pedaços sem dono claro.',1.25)]},
cidade:{aba:'Cidade',titulo:'Sinos de São Bento',sub:'Dois minutos no centro de São Paulo',credito:'Gravação de abomfim, CC BY 4.0',link:'https://freesound.org/people/abomfim/sounds/256330/',canais:[
 c_('estalos','Estalos','passos, batidas, objetos','#ffd45c','Tudo que é seco e rápido vira um risco em pé: passos, algo que cai, metal batendo. São vários sons diferentes no mesmo canal.',1.1),
 c_('zunido','Zunido','origem desconhecida','#8fd160','Uma linha fina e parada em 5,3 mil hertz, quase o tempo todo. Bem baixinha na mistura. A frequência bate com um Mi muito agudo.',.8),
 c_('apitos','Apitos','freios, pássaros, guinchos','#f071b4','Sons agudos com altura definida. O traço reto e longo aos 22 segundos é o mais nítido deles.'),
 c_('sinos','Sinos pequenos','anunciam a hora','#62b8f2','Tocam dos 45 aos 61 segundos, antes do sino grande. Cada linha horizontal é uma parte do som do mesmo sino.',1.4),
 c_('sino','Sino grande','doze badaladas','#ffb02e','Doze batidas, uma a cada 2,6 segundos, a partir de 1:01. As linhas graves continuam soando depois que as agudas somem.',1.6),
 c_('vozes','Vozes','conversa na rua','#ff7a7a','Gente falando perto e longe. Pega também pombos e outros sons na mesma altura da fala, então é o canal menos puro.',1.3),
 c_('rumor','Rumor da cidade','trânsito e vento','#9fb0ff','Tudo abaixo de 260 hertz: motores ao longe, vento no microfone, o grave que a gente só percebe quando para.',1.2),
 c_('resto','Ar da rua','todo o resto','#8fb0ac','O chiado geral que sobrou depois de separar os outros sete.',1.1)]},
};
