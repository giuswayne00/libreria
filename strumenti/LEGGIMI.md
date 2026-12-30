# Strumenti

Servono a modificare l'app. L'app pubblicata è nella radice del repository: non va cambiata a mano, perché `sw.js` contiene l'impronta di ogni file e rifiuta quelli che non corrispondono.

- `sorgenti/`: pagina, stili e codice comuni. È anche la versione che gira come artifact su Claude, con il suo `store.js`.
- `telefono/`: ciò che cambia nell'app da telefono (archivio sul dispositivo, avvio, icone).
- `../dati/raccolta.json`: i libri e le note di partenza.
- `costruisci.py`: crea `dist/`; con `--pubblica` la copia nella radice.
- `test/`: `dati.test.js` prova lettura e salvataggio, gli altri due provano `dist/` in un browser (serve Playwright).

## Fare una modifica

```sh
python3 strumenti/costruisci.py
node strumenti/test/dati.test.js
node strumenti/test/browser.test.js
node strumenti/test/aggiornamento.test.js
python3 strumenti/costruisci.py --pubblica
```

## Aggiungere o cambiare libri

In `dati/raccolta.json` ogni voce nuova vuole un `id` unico, `updated` va aggiornato su ogni voce cambiata e `date` in cima al file va cambiato sempre: è così che il telefono si accorge delle novità. Ciò che è stato modificato o eliminato sul telefono non viene toccato.
