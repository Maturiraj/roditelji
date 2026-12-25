# Maturiraj/roditelji

Roditeljski portal.

Ovo je modul aplikacije Maturiraj. Paketi, okvir i zaključane verzije modula su u [app](https://github.com/Maturiraj/app), koji mora biti kloniran pokraj ovog repozitorija, na grani `plan/v1-integracija`.

## Opseg

- Mape: `app/api/parent/`, `app/roditelji/`, `components/roditelji/`, `lib/roditelji/`.
- Uvoz `@/...` može voditi u drugi modul. Vlasnika pokazuje `../app/integration/ownership.json`, a tuđu datoteku mijenjaj u njezinu repozitoriju.
- Podaci djeteta traže provjeru prava na poslužitelju i neovisan pregled prije PR-a.

## Provjera

Jednom pokreni `npm ci` u `../app`, zatim iz ovog repozitorija:

```
node ../app/scripts/integration/provjeri-modul.mjs roditelji security
```

- Bez područja pokreće sve testove aplikacije.
- `--dev` pokreće aplikaciju i prati izmjene.

## Rad

- Jedan zadatak, jedna grana (`feat/`, `fix/` ili `chore/`), PR prema `main`. Ne spajaj bez izričitog zahtjeva.
- PR se spaja opcijom *Create a merge commit*, jer `app` pamti točan commit.
- Nakon spajanja `app` preuzima verziju: `npm run sastavi -- --zakljucaj roditelji` i PR u `app`.
- Traži simbol (`rg -l`), zatim čitaj samo potreban raspon redaka.
