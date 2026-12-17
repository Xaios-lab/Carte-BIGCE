/* BIG CE Budget – lecture locale d'un texte OCR. Aucune donnée réseau ou persistée ici. */
(function (root) {
  'use strict';

  const fold = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()
    .replace(/[’‘]/g, "'").replace(/[−–—]/g, '-');
  const pad = n => String(n).padStart(2, '0');
  const money = /\b(?:XPF|F(?:RANCS?)?\.?\s*C\.?\s*F\.?\s*P|CFP|FRANCS?|F)\b\.?/g;
  const foreignMoney = /(?:^|[^A-Z])(?:USD|EUR|NZD|AUD|EUROS?)\b|[€$]/;
  const numericDate = /(?:^|[^\d./-])(20\d\d|\d{1,2})\s*([./-])\s*(\d{1,2})\s*\2\s*(20\d\d|\d{1,2})(?!\d|[./-]\d)/;
  const rate = /[+-]?\s*\d+(?:[.,]\d+)?\s*%/g;
  const amountOnly = /^[\s0-9(.,+'=):*\-/]+$/;
  const title = /\b(?:TICKETS?|FACTURE|RECU|AVOIR|TRANSACTION|VENTE|BON DE CAISSE)\b/;
  const qty = /\b(?:ARTICLES?|QTE|QUANTITE|PRODUITS?|POINTS?|NBRE?|NOMBRE)\b/;
  const payment = /\b(?:RENDU|RENDRE|MONNAIE|RENDUES?|CB|VISA|MASTERCARD|CARTE BANCAIRE|CARTE BLEUE|ESPECES?|CHEQUES?|REGLEMENTS?|PAIEMENTS?|ENCAISSE|ACOMPTE|RESTE|SOLDE|A RENDRE|MONTANT RECU|MONTANT VERSE)\b/;
  const discounts = /\b(?:REM|REMISES?|REDUC(?:TIONS?)?|RABAIS|RISTOURNES?|PROMO(?:TIONS?)?|ECONOMI(?:ES?|SE[ES]?)|AVANTAGES?|ESCOMPTES?)\b/;
  const bigce = /\bB[ .]?[I1][ .]?G[ .-]*C[ .]?E\b/;
  const labelPattern = /\b(?:NET(?: A (?:PAYER|REGLER))?|A PAYER|A REGLER|TOTAL|TTC|HT|TVA|MONTANT|SOMME DUE|REMBOURSEMENT)\b/;
  const months = ['JAN', 'FEV', 'MARS', 'AVR', 'MAI', 'JUIN', 'JUIL', 'AOU', 'SEP', 'OCT', 'NOV', 'DEC'];

  function canonical(s) {
    return fold(s)
      .replace(/\b(T[O0]T[A4][L1]|MONTANT|NET)(?=TTC|HT|TVA|A[ ]*PAYER)/g, '$1 ')
      .replace(/\bT[. ]*V[. ]*A\b\.?/g, 'TVA')
      .replace(/\bT[. ]*T[. ]*C\b\.?|\bTOUTES TAXES COMPRISES\b/g, 'TTC')
      .replace(/\bH[. ]*T\b\.?|\bHORS TAXES?\b/g, 'HT')
      .replace(/\bT[O0]T[A4][L1]\b/g, 'TOTAL')
      .replace(/\bA\s*P[A4]YER\b/g, 'A PAYER')
      .replace(/\b(TTC|HT|TVA|TOTAL|PAYER)(\d)/g,'$1 $2')
      .replace(/(\d)\s+OOO\b/g,'$1 000')
      .replace(/\b[0-9OI]+(?:[.,][0-9OI]+)*\b/g, s =>
        /\d/.test(s) ? s.replace(/O/g,'0').replace(/I/g,'1') : s)
      .replace(/\s+/g, ' ').trim();
  }

  // Ne pas confondre dates de validité, horaires d'ouverture et date de vente.
  function readMeta(lines, out, raw, summaryIndex) {
    let bestDate = 0, bestTime = 0, bestRef = 0;
    for (const [index, line] of lines.entries()) {
      if (/\b(?:VALIDITE|VALABLE|EXP(?:IRE|IRATION)?|OUVERT|OUVERTURE|HORAIRES?|ECHEANCE|NAISSANCE|FERME|FIDELITE|PROCHAIN|DU .+ AU)\b/.test(line)) continue;
      const numeric = line.match(numericDate);
      const letters = line.match(/\b(\d{1,2})(?:ER)?\s+([A-Z]{3,9})\.?\s+(20\d\d)\b/);
      const time = line.match(/(?:^|\D)([01]?\d|2[0-3])\s*[:H]\s*([0-5]\d)(?!\d)/);
      const score = 1 + (/\b(?:DATE|LE|ACHAT)\b/.test(line) ? 2 : 0) + (title.test(line) ? 2 : 0);
      let y, m, d;
      if (numeric) {
        const iso = numeric[1].length === 4;
        y = +(iso ? numeric[1] : numeric[4]);
        if (y < 100) y += 2000;
        m = +numeric[3]; d = +(iso ? numeric[4] : numeric[1]);
      } else if (letters) {
        y = +letters[3]; d = +letters[1];
        m = 1 + months.findIndex(n => letters[2].startsWith(n));
      }
      const dated = y && m > 0 && m < 13 && d > 0 && d <= new Date(Date.UTC(y, m, 0)).getUTCDate();
      if (dated && score + (time ? 3 : 0) > bestDate) {
        bestDate = score + (time ? 3 : 0);
        out.date = y + '-' + pad(m) + '-' + pad(d);
      }
      if (time && score + (dated ? 5 : 0) > bestTime) {
        bestTime = score + (dated ? 5 : 0);
        out.time = pad(time[1]) + ':' + time[2];
      }
      // Les références alphanumériques ne subissent pas les corrections O/0 ou I/1.
      const refLine = fold(raw[index]);
      const ref = refLine.match(/\b(TICKET(?: DE CAISSE)?|FACTURE|RECU|AVOIR|TRANSACTION|BON DE CAISSE)\b\s*(?:N(?:[°ºO]|UM(?:ERO)?)?\.?|REF\.?)?\s*[:#=.-]*\s*([A-Z0-9][A-Z0-9_./-]{1,47})\b(?!:\d)/);
      if (ref && ref[1] === 'AVOIR' && summaryIndex >= 0 && index > summaryIndex) continue;
      const rank = ref && (ref[1] === 'TRANSACTION' ? 1 : 2);
      if (rank > bestRef && !/\b(?:DATE|HEURE|TOTAL|MONTANT|PAIEMENT|CB)\b.*\b(?:TICKET|TRANSACTION|FACTURE)\b/.test(refLine) && /\d/.test(ref[2]) && !/^(?:\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|20\d\d-\d\d-\d\d)$/.test(ref[2])) {
        bestRef = rank;
        out.reference = ref[2];
      }
    }
  }

  function readHeaders(raw) {
    const result = [];
    for (const row of raw.slice(0, 16)) {
      const text = row.replace(/^[\s#*~|=_:+.•-]+|[\s#*~|=_:+.•-]+$/g, '')
        .replace(/^(?:BIENVENUE (?:CHEZ|À|AU|DANS VOTRE MAGASIN)|(?:ENSEIGNE|MAGASIN|SOCIÉTÉ)\s*:)\s+/i, '');
      const s = fold(text);
      if (foreignMoney.test(s) || /^(?:TOTAL|NET|MONTANT|TTC|HT|TVA)$/.test(s)) continue;
      const dateLabel = s.match(/\b\d{1,2}(?:ER)? ([A-Z]{3,9})\.? \d{2,4}\b/);
      if (dateLabel && months.some(n => dateLabel[1].startsWith(n))) continue;
      if (/\b(?:TEL(?:EPHONE)?|FAX|BP|B\.P|CAISSE|DATE|HEURE|SIRET|RCS)\b/.test(s)) continue;
      if (/^\d+\s*(?:X\s+|[A-Z]{2,})/.test(s) && /\d\s*[A-Z]?$/.test(s)) break;
      if (qty.test(s) || /\b(?:DESIGNATION|PU|P\.U|LIBELLE|MONTANT|ARTICLE|PRIX|TTC|TOTAUX|SOUS[- ]TOTAL|A PAYER)\b/.test(s)
        || (/\d/.test(s) && /\b(?:TOTAL|REMISE|REDUCTION|TVA|HT|PROMO|PAIEMENT|CB|RENDU)\b/.test(s))) break;
      if (/\d\s*(?:XPF|CFP|F(?:\.?\s*C\.?\s*F\.?\s*P)?)\.?\s*$/i.test(s)
        || (/\s[+-]?\s?\d[\d., ]*\s*[A-Z]?$/i.test(s) && !/(?:\b2000|\b24|\b[1-9])$/.test(s) && !title.test(s) && !/[/:]|\b(?:BP|TEL|B\.P|RCS|CAISSE|SIRET|TAHITI)\b/.test(s))) break;
      if (s.length > 96 || !/[A-Z]{2}/.test(s) || /[@<>%]|WWW\.|HTTP|\.PF\b|\.COM\b|\d.*\d.*\d.*\d.*\d/.test(s)) continue;
      if (title.test(s) || payment.test(s) || discounts.test(s) || bigce.test(s)) continue;
      if (/\b(?:TEL(?:EPHONE)?|FAX|MAIL|SMS|MOBILE|ADRESSE|B\.?\s*P|PK|RUE|AVENUE|AV|ROUTE|BD|BOULEVARD|IMMEUBLE|ZI|ZAC|LOTISSEMENT|CONTACT|N[°O]? TAHITI|RCS|SIRE[NT]|PATENTE|CODE POSTAL|TVA|CAPITAL|REF|HEURE|DATE|JOUR|REMBOURSEMENT|SIGNATURE|RETOUR|IDENTIFIANT|CLIENTE?|NOM|CARTE|PERSONNEL|OPERATEUR|VENDEU(?:R|SE)|SERVEUR|TABLE|COMMANDE|CAISS[EI]\w*|DUPLICATA|EXEMPLAIRE|MERCI|BONJOUR|AU REVOIR|BIENVENUE|OUVERT|HORAIRES?|FIDELITE|MODE DE|MOT DE PASSE|BON D'ACHAT|ORIGINAL)\b/.test(s)) continue;
      if (/^(?:SARL|SAS|SA|POLYNESIE FRANCAISE|TAHITI|MO'OREA|MOOREA|FAAA|FAA'A|PUNAAUIA|ARUE|PAPEETE|PIRAE|PAEA|TARAVAO|MAHINA|PAPARA|TIPAERUI)$/.test(s)) continue;
      if (!result.includes(text)) result.push(text);
      if (result.length === 6) break;
    }
    return result;
  }

  // Séparateurs français ou anglo-saxons. Les fractions de franc sont signalées.
  function number(s, warn) {
    const signed = /^(?:-|\()|-$/.test(s.trim());
    const digits = s.replace(/[^0-9.,]/g, '');
    const decimal = digits.match(/[.,](\d{1,2})$/);
    if (decimal && +decimal[1]) warn('Montant décimal arrondi au franc. Vérifie la devise.');
    const integer = (decimal ? digits.slice(0, -decimal[0].length) : digits).replace(/[.,]/g,'');
    const value = +integer + (decimal && +('0.' + decimal[1]) >= 0.5 ? 1 : 0);
    return !integer || value > 999999999 ? null : (signed && value ? -value : value);
  }

  function lastAmount(s, warn) {
    const clean = s.replace(numericDate, ' ').replace(rate, ' ').replace(money, ' ').replace(/\d{1,2}[:H]\d\d(?::\d\d)?/g, ' ');
    const tokens = clean.match(/(?:[-+(]\s*)?(?:\d{1,3}(?:[ .,']\d{3})+(?!\d)|\d+)(?:[.,]\d{1,2})?(?:\s*[-)])?/g);
    return tokens ? number(tokens[tokens.length - 1], warn) : null;
  }

  // Une contre-valeur en euros peut être imprimée à droite du total en francs.
  // Ne jamais arrondir ou convertir ce montant étranger en F CFP.
  function localAmountLine(s, warn) {
    if (!foreignMoney.test(s)) return s;
    const francs = s.match(/\d[\d.,' ]*(?:XPF|F(?:RANCS?)?\.?\s*C\.?\s*F\.?\s*P|CFP|FRANCS?|F)\b/);
    if (!francs) {
      warn('Devise différente du F CFP. Saisis les montants en francs.');
      return '';
    }
    warn('Plusieurs devises détectées. Vérifie le montant en F CFP.');
    const before = s.slice(0, francs.index);
    if (!foreignMoney.test(before)) return before + francs[0];
    // « TOTAL TTC 8,38 € / 1 000 XPF » : conserver le libellé du total.
    return before.split(/\d|[€$]|\b(?:USD|EUR|NZD|AUD|EUROS?)\b/, 1)[0] + ' ' + francs[0];
  }

  function columns(line) {
    const header = line.replace(/TAUX (?:DE )?TVA/g, 'TAUX').replace(/BASE HT/g, 'HT').replace(/\bBASE\b/g, 'HT');
    const keys = (header.match(/\b(?:HT|TVA|TTC)\b/g) || []).map(k => k === 'TVA' ? 'vat' : k.toLowerCase());
    return [...new Set(keys.reverse())].reverse();
  }

  // « 1 000 160 1 160 » : choisir une division en colonnes qui vérifie HT + TVA = TTC.
  function tableNumbers(line, keys) {
    const parts = line.replace(/^.*%/, '').replace(money,' ').replace(/\|/g,' ').trim().split(/\s+/);
    if (parts.length > 12 || parts.length < keys.length) return null;
    const read = (start, values) => {
      if (values.length === keys.length) {
        if (start !== parts.length) return null;
        const row = Object.fromEntries(keys.map((k,i) => [k, values[i]]));
        if (keys.length === 3 && row.ht + row.vat !== row.ttc) return null;
        if (Math.abs(row.vat) > Math.abs(row.ht ?? row.ttc)) return null;
        return row;
      }
      for (let end = start + 1; end <= Math.min(start + 3, parts.length); end++) {
        const token = parts.slice(start, end).join(' ');
        if (!/^-?(?:\d+|\d{1,3}(?:[ .,']\d{3})+)(?:[.,]\d{1,2})?-?$/.test(token)) continue;
        const value = number(token, () => {});
        if (value !== null) {
          const row = read(end, values.concat(value));
          if (row) return row;
        }
      }
      return null;
    };
    return read(0, []);
  }

  // Consommer la table séparément pour que son « TOTAL » ne masque jamais le TTC payé.
  function taxTables(lines, offer, warn) {
    const used = new Set();
    lines.forEach((line, index) => {
      const keys = columns(line);
      if (/\d/.test(line) || keys.length < 2 || !keys.includes('vat')) return;
      used.add(index);
      const sums = Object.fromEntries(keys.map(k => [k, 0]));
      let rows = 0;
      for (let j = index + 1; j < Math.min(lines.length, index + 18); j++) {
        let body = lines[j];
        if (/^[-_*+|\s=.]+$/.test(body)) continue;
        const total = /^(?:TOTAL|TOTAUX|SOMME)\b/.test(body);
        if (total) body = body.replace(/^\w+\s*:?\s*/, '');
        else if (!body.includes('%')) {
          body = body.replace(/^[A-Z]\s+/, '');
          if (/\bTAUX\b/.test(line)) body = body.replace(/^\d{1,2}(?:[.,]\d+)?\s+/, '');
        }
        const numeric = body.replace(/^(?:[A-Z0-9]+\s+)?\d+(?:[.,]\d*)?\s*%/, '').replace(money, '').replace(/\|/g,'');
        if (!amountOnly.test(numeric)) break;
        const row = tableNumbers(body, keys);
        if (total) {
          if (row) {
            used.add(j);
            keys.forEach(k => offer(k, row[k], 70));
          }
          break;
        }
        if (!row) {
          rows = 0;
          warn('Tableau de TVA ambigu. Vérifie le détail des taxes.');
          break;
        }
        used.add(j);
        rows++;
        keys.forEach(k => { sums[k] += row[k]; });
      }
      if (rows) keys.forEach(k => offer(k, sums[k], 55));
    });
    return used;
  }

  // Sans entête de tableau, « TVA 16 % 2 000 320 » n'est interprété
  // comme deux colonnes qu'à condition que leur taux coïncide.
  function taxDetail(line) {
    const match = line.match(/\bTVA\b[^0-9]*?(\d{1,2}(?:[.,]\d+)?)\s*%\s*(?:SUR )?(.+)/);
    if (!match) return null;
    const share = Number(match[1].replace(',','.')) / 100;
    const amounts = match[2].replace(/[:=]/g,' ');
    const row = tableNumbers(amounts, ['ht', 'vat', 'ttc']) || tableNumbers(amounts, ['ht','vat']);
    if (row && Math.abs(row.ht) > 9 && Math.abs(row.ht * share - row.vat) <= 0.5) return row;
    return null;
  }

  function parse(rawText) {
    const out = {merchant: '', date: '', ttc: null, ht: null, vat: null,
      discount_bigce: null, discount_other: null, reference: '', time: '', headers: [], warnings: []};
    const warn = msg => { if (!out.warnings.includes(msg)) out.warnings.push(msg); };
    const raw = String(rawText || '').slice(0, 65536).replace(/[\u00a0\u2007\u202f\t]/g,' ')
      .split(/[\r\n]+/).slice(0, 1024).map(s => s.slice(0,512).replace(/\s+/g,' ').trim()).filter(Boolean);
    const lines = raw.map(canonical);
    const summaryIndex = lines.findIndex(s => /\b(?:TOTAL|TTC|A PAYER|A REGLER)\b.*\d/.test(s));
    readMeta(lines, out, raw, summaryIndex);
    out.headers = readHeaders(raw);
    out.merchant = out.headers[0] || '';
    const ranks = {ttc: 0, ht: 0, vat: 0};
    const offer = (key, value, rank) => {
      if (value === null || !Number.isSafeInteger(value) || Math.abs(value) > 999999999 || ranks[key] > rank) return;
      if (ranks[key] === rank && out[key] !== value) warn('Plusieurs montants possibles. Vérifie le récapitulatif.');
      out[key] = value;
      ranks[key] = rank;
    };
    const used = taxTables(lines, offer, warn);
    let totalDiscount = null, bigTotal = null, otherTotal = null, taxSum = null, htSum = null;
    // Un avoir cité parmi les moyens de paiement n'inverse pas le signe d'un achat.
    const preamble = lines.slice(0, summaryIndex < 0 ? 12 : Math.min(summaryIndex,12));
    const isCredit = preamble.some(s => /^(?:TICKET D'AVOIR|AVOIR(?:\s*(?:$|N[°O]?|#|:))|REMBOURSEMENT(?:\s+TOTAL|\s*:|$))/.test(s));

    for (let i = 0; i < lines.length; i++) {
      if (used.has(i)) continue;
      let s = lines[i].replace(/^[\s*|#=~]+/, '')
        .replace(/\bNET DE (?:REMISES?|REDUCTIONS?)\b(?: BIG[ .-]*CE\b)?/, 'NET')
        .replace(/\bAPRES (?:LES? |LA )?(?:REMISES?|REDUCTIONS?)\b(?: BIG[ .-]*CE\b)?/, '');
      if (/\b(?:SOUS[ -]?TOTAL|S[/. -]?TOTAL|SUB[ -]?TOTAL|AVANT REMISE|HORS REMISE|HORS REDUCTION|CUMUL(?:E[ES]?S?)?|ANNUELLES?|SUR L'ANNEE|DEPUIS|RESTANT|SOLDE|RESTE A|DEJA PAYE|POURBOIRE|POINTS?|VALABLE|VALIDITE|PROCHAIN|EXPIRE|INTRACOMMUNAUTAIRE|NON APPLICABLE)\b/.test(s)) continue;
      if (!labelPattern.test(s) && !discounts.test(s) && !bigce.test(s)) continue;
      const p = s.search(payment);
      if (p >= 0) s = s.slice(0,p);
      if (p >= 0 && !/\d/.test(s)) continue;
      s = localAmountLine(s, warn);
      if (!s) continue;
      if (!/\d/.test(s.replace(rate,'')) && lines[i+1] && /^\s*[-+(]?\s*\d[\d .',]*[-)]?\s*$/.test(lines[i+1].replace(money,''))) {
        s += ' ' + lines[i+1];
      }
      // « Total 3 000 F TTC (dont TVA 143) » et « Net à payer 3 000 dont 143 F de TVA ».
      const included = s.match(/^(.+?)\s+\(?\s*DONT\s+(.+)$/);
      if (included && /\bTVA\b/.test(included[2]) && labelPattern.test(included[1]) && /\d/.test(included[1])) {
        offer('vat', lastAmount(included[2], warn), 80);
        s = included[1];
      }
      const value = lastAmount(s, warn);
      if (value === null) continue;
      const bigDiscount = bigce.test(s) && !/\b(?:CARTE|NUMERO|N[°O]?|CLIENT)\b/.test(s)
        && /(?:^|\D)-\s*\d|\d\s*-$|%|\d\s*(?:F|XPF|CFP)/.test(s);
      if (discounts.test(s) || bigDiscount) {
        const discount = Math.abs(value);
        const summary = /\b(?:TOTAL|TOTALE|TOTALES|ECONOMI(?:ES?|SE[ES]?))\b/.test(s);
        if (summary && bigce.test(s)) bigTotal = discount;
        else if (summary && /\bAUTRES?\b/.test(s)) otherTotal = discount;
        else if (summary) totalDiscount = discount;
        else {
          const key = bigce.test(s) ? 'discount_bigce' : 'discount_other';
          out[key] = (out[key] || 0) + discount;
        }
        continue;
      }
      if (qty.test(s) && !/\b(?:TTC|A PAYER)\b/.test(s)) continue;
      const keys = [...s.matchAll(/\b(?:HT|TVA|TTC)\b/g)];
      if (keys.length > 1) {
        // Ex. « HT 1000  TVA 160  TTC 1160 » ou « TTC 1160 dont TVA 160 ».
        keys.forEach((m, idx) => {
          const part = s.slice(m.index + m[0].length, idx + 1 < keys.length ? keys[idx+1].index : s.length);
          const k = m[0] === 'TVA' ? 'vat' : m[0].toLowerCase();
          offer(k, lastAmount(part, warn), 80);
        });
      } else if (/\b(?:TVA|HT)\b/.test(s)) {
        const key = /\bTVA\b/.test(s) ? 'vat' : 'ht';
        if (s.includes('%') && !/\bTOTAL\b/.test(s)) {
          const detail = key === 'vat' ? taxDetail(s) : null;
          if (key === 'vat') taxSum = (taxSum || 0) + (detail ? detail.vat : value);
          else htSum = (htSum || 0) + value;
        } else offer(key, value, /\bTOTAL\b/.test(s) ? 95 : 80);
      } else if (/\b(?:A PAYER|A REGLER|SOMME DUE|REMBOURSEMENT)\b/.test(s)) offer('ttc',value,110);
      else if (/\bTTC\b/.test(s)) offer('ttc', value, /\b(?:NET|TOTAL)\b/.test(s) ? 100 : 90);
      else if (/^(?:(?:MONTANT|NET) )?(?:TOTAL|NET)\b(?:\s+(?:GENERAL|FINAL|DU|FACTURE|ACHAT|DES ACHATS|NET|DE LA VENTE))?\s*[:=.() /+-]*\d/.test(s.replace(money,''))) offer('ttc',value,75);
      else if (/^MONTANT\s*[:=.-]*\s*\d/.test(s.replace(money,''))) offer('ttc',value,40);
    }

    offer('vat', taxSum, 50);
    offer('ht', htSum, 50);
    if (bigTotal !== null) out.discount_bigce = bigTotal;
    if (otherTotal !== null) out.discount_other = otherTotal;
    if (totalDiscount !== null) {
      const remainder = totalDiscount - (out.discount_bigce || 0);
      if (remainder < 0 || (out.discount_other !== null && out.discount_other !== remainder)) {
        warn('Vérifie la répartition des remises.');
      }
      // Le récapitulatif explicite évite de cumuler deux fois les remises de ligne.
      if (remainder >= 0 && (remainder || !out.discount_bigce || out.discount_other !== null)) {
        out.discount_other = remainder;
      }
    }
    if (isCredit || out.ttc < 0) {
      for (const k of ['ttc','vat','ht']) if (out[k] > 0) out[k] = -out[k];
      warn('Avoir ou remboursement détecté. Vérifie le signe des montants.');
    }
    if (out.ttc !== null && out.vat !== null && Math.abs(out.vat) > Math.abs(out.ttc)) {
      out.vat = null;
      warn('TVA ambiguë. Vérifie son montant.');
    }
    if (out.ttc !== null && out.ht !== null && out.vat !== null && out.ttc !== out.ht + out.vat) {
      warn('Le HT et la TVA ne correspondent pas au TTC.');
    }
    if (!out.merchant) warn('Enseigne à préciser.');
    if (!out.date) warn('Date à préciser.');
    if (out.ttc === null) warn('Total TTC à préciser.');
    return out;
  }

  root.BCEParse = parse;
})(globalThis);
