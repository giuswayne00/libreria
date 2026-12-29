// Dati di esempio, mostrati finche la libreria e vuota.
window.LIB = window.LIB || {};
{
// titolo, autore, stato, voto, avanzamento, anno, pagine, frase, note, [fonte]
const D = [
["Il nome della rosa","Umberto Eco","letti",5,100,1980,610,"Il sapere chiuso a chiave non salva nessuno.",{"Idee chiave":["La biblioteca come labirinto: il sapere può essere custodito o nascosto","Il riso fa paura perché toglie autorità"],"Collegamenti":["[[Le città invisibili]]"]}],
["Le città invisibili","Italo Calvino","letti",5,100,1972,165,"Ogni città è una domanda.",{"Idee chiave":["Ogni città descritta è anche un modo di guardare Venezia","Un luogo vale per le domande a cui risponde"],"Da riprendere":["Rileggere il finale"]}],
["Pensieri lenti e veloci","Daniel Kahneman","letti",4,100,2011,550,"Quando sono sicuro, rallento.",{"Idee chiave":["Sistema 1 è rapido e automatico, Sistema 2 è lento e costa fatica","Una perdita pesa più di un guadagno uguale"],"Da applicare":["Prima di decidere, cercare il tasso di base"],"Collegamenti":["[[Sapiens]]"]}],
["Sapiens","Yuval Noah Harari","ora",0,62,2011,540,"Siamo fatti di storie condivise.",{"Idee chiave":["Cooperiamo in grandi gruppi grazie a storie condivise","Denaro, stati e aziende esistono perché ci crediamo insieme"],"Collegamenti":["[[Pensieri lenti e veloci]]"]}],
["1984","George Orwell","letti",5,100,1949,330,"Meno parole, meno pensieri.",{"Idee chiave":["Restringere la lingua restringe ciò che si può pensare","Chi controlla il passato controlla il presente"]}],
["Il barone rampante","Italo Calvino","letti",4,100,1957,260,"Da lontano si vede meglio.",{"Idee chiave":["Prendere distanza dal mondo per vederlo meglio, senza smettere di farne parte"]}],
["Dune","Frank Herbert","leggere",0,0,1965,680,"",{}],
["Siddhartha","Hermann Hesse","letti",4,100,1922,170,"Il fiume lo sapeva già.",{"Idee chiave":["La saggezza non si trasmette, si può solo vivere"]}],
["Se questo è un uomo","Primo Levi","letti",5,100,1947,215,"Ricordare è un dovere.",{"Idee chiave":["Testimoniare come dovere, con un linguaggio asciutto e preciso"]}],
["Il Gattopardo","Tomasi di Lampedusa","letti",5,100,1958,300,"",{}],
["I fratelli Karamazov","Fëdor Dostoevskij","leggere",0,0,1880,960,"",{}],
["Atomic Habits","James Clear","letti",4,100,2018,290,"Un po' ogni giorno.",{"Idee chiave":["Contano i sistemi più degli obiettivi","Rendere l'abitudine ovvia, attraente, facile, soddisfacente"],"Da applicare":["Agganciare la lettura al caffè del mattino"]}],
["L'amica geniale","Elena Ferrante","leggere",0,0,2011,400,"",{}],
["Memorie di Adriano","Marguerite Yourcenar","leggere",0,0,1951,330,"",{}],
["Antifragile","Nassim N. Taleb","leggere",0,0,2012,550,"Perché leggerlo: lo citano spesso parlando di rischio.",{}],
["As We May Think","Vannevar Bush","letti",0,100,1945,0,"Le idee vivono di collegamenti.",{"Idee chiave":["Il memex: un archivio personale che collega i documenti per associazione","È l'antenato delle note collegate"]},"The Atlantic"],
["The Tail End","Tim Urban","letti",0,100,2015,0,"Contare i momenti, non gli anni.",{"Idee chiave":["Contare in eventi, non in anni, il tempo che resta con chi ami"]},"Wait But Why"],
["How to Do Great Work","Paul Graham","letti",0,100,2023,0,"Segui la curiosità fino al bordo.",{"Idee chiave":["Seguire la curiosità fino al confine di un campo e notare i vuoti"]},"paulgraham.com"]
];
window.LIB.demo = D.map(([title, author, status, rating, progress, year, pages, quote, n, source], i) => {
  const when = new Date(Date.UTC(2025, 0, 30 - i)).toISOString(), kind = source ? "articolo" : "libro";
  const it = { id: "demo-" + (i + 1), kind, status, title, author, year, rating, progress, quote, notes: Object.entries(n).map(([h, l]) => `## ${h}\n${l.map(x => "- " + x).join("\n")}`).join("\n\n"), path: `${source ? "Articoli" : "Libri"}/${title}.md`, tags: [], cover: "", color: "", created: when, updated: when, demo: true };
  if (source) it.source = source; else it.pages = pages;
  return it;
});
}
