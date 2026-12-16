'use strict';

export default function redactPrivateText(source) {
    const startOver = 'Start over with a brief description of the issue in your own words.';
    if (source.length > 100000) {
        return { title: 'This text is too long', message: 'Start over with an excerpt under 100,000 characters.' };
    }

    const spans = [];
    const discovered = new Map();
    function match(type, pattern, { groups = [0], reuse = false, accept = () => true } = {}) {
        for (const hit of source.matchAll(pattern)) {
            const group = groups.find(index => hit[index]);
            const value = hit[group];
            if (!value || !accept(value)) continue;
            const [start, end] = hit.indices[group];
            spans.push({ start, end, type });
            if (reuse && value.trim().length > 2 && !discovered.has(value.toLowerCase())) {
                discovered.set(value.toLowerCase(), { value, type });
            }
        }
    }

    // Without a matching footer, the rest of the paste may still contain key material.
    match('PRIVATE KEY', /-{4,5}[ \t]*BEGIN[ \t]+((?:[A-Z0-9]+[ \t]+)*PRIVATE KEY(?: BLOCK)?)[ \t]*-{4,5}[\s\S]*?(?:-{4,5}[ \t]*END[ \t]+\1[ \t]*-{4,5}|(?![\s\S]))/dgi);

    const credentialFields = [
        ['PASSWORD', /password|passwd|pwd|passcode/],
        ['API KEY', /(?:x[ _-]?)?api[ _-]?key|client[ _-]?secret|aws[ _-]?secret[ _-]?access[ _-]?key/],
        ['TOKEN', /(?:(?:access|refresh|session|auth|id)[ _-]?)?token|(?:proxy[ _-]?)?authorization|(?:set[ _-]?)?cookie/]
    ];
    const fieldNames = credentialFields.map(([, field]) => field.source).join('|');
    // A quote encloses the whole value, including escaped quotes and line breaks.
    // For unquoted values, keep punctuation inside the match unless it separates credential fields.
    const quoted = /"((?:\\[\s\S]|[^"\\])*\\?)(?:"|$)|'((?:\\[\s\S]|[^'\\])*\\?)(?:'|$)/;
    const plain = /([^\s"'][^\r\n]*?)/;
    const endOfValue = '(?=' + /[\r\n]|$/.source + '|[;,][ \\t]*["\']?(?:' + fieldNames + ')["\']?[ \\t]*[:=])';
    for (const [type, field] of credentialFields) {
        const prefix = '(?<![\\w])(?:' + field.source + ')["\']?(?:\\s*[:=]\\s*|[ \\t]+is[ \\t]+)';
        const pattern = new RegExp(prefix + '(?:' + quoted.source + '|' + plain.source + endOfValue + ')', 'dgi');
        match(type, pattern, { groups: [1, 2, 3], reuse: true });
    }
    match('TOKEN', /\bBearer[ \t]+([A-Za-z0-9._~+/=-]+)/dgi, { groups: [1], reuse: true });
    match('API KEY', /\b(?:sk-[A-Za-z0-9_-]{16,}|(?:AKIA|ASIA)[A-Z0-9]{16})/dg);
    match('TOKEN', /\b(?:gh[pousr]_[A-Za-z0-9_]{20,}|github_pat_[A-Za-z0-9_]{20,}|eyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)/dg);
    match('PASSWORD', /\b[a-z][a-z0-9+.-]*:\/\/[^\s/:@]+:[^\s/@]+@[^\s<>"']*/dgi);

    match('SSN', /\b\d{3}-\d{2}-\d{4}\b/dg);
    match('PAYMENT CARD', /(?<!\d)\d(?:[ -]?\d){12,18}(?!\d)/dg, { accept: looksLikePaymentCard });

    const recordFields = [
        ['SSN', /ssn|social security(?: number)?/],
        ['PASSPORT', /passport(?: number)?/],
        ['BANK DETAIL', /bank account(?: number)?|routing number/],
        ['PAYMENT CARD', /(?:credit|debit|payment) card(?: number)?|cvv|cvc/],
        ['MEDICAL DETAIL', /medical record(?: number)?|patient[ _-]?id|mrn|diagnosis/]
    ];
    for (const [type, field] of recordFields) {
        const prefix = '\\b(?:' + field.source + ')["\']?\\s*[:=#]\\s*';
        // Keep field labels and quotation marks intact, including in pasted JSON.
        match(type, new RegExp(prefix + /"((?:\\.|[^"\\\r\n])*)"/.source, 'dgi'), { groups: [1], reuse: true });
        match(type, new RegExp(prefix + /'((?:\\.|[^'\\\r\n])*)'/.source, 'dgi'), { groups: [1], reuse: true });
        match(type, new RegExp(prefix + /([^\s"',;}\]][^\r\n;}\]]*)/.source, 'dgi'), { groups: [1], reuse: true });
    }

    match('EMAIL', /(?<![\p{L}\p{N}])[\p{L}\p{N}.!#$%&'*+/=?^_\x60{|}~-]{1,64}@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/dgu);
    match('PHONE', /(?<![\w+])(?:\+?1[ .-]?)?(?:\(\d{3}\)[ .-]?|\d{3}[ .-]?)\d{3}[ .-]?\d{4}(?!\w)/dg);
    match('PHONE', /(?<!\w)\+\d(?:[ ().-]?\d){7,14}(?!\d)/dg);
    match('IP', /\b(?:\d{1,3}\.){3}\d{1,3}\b/dg, {
        accept: value => value.split('.').every(part => Number(part) <= 255)
    });
    match('IP', /(?<![\w:])(?:[0-9a-f]{0,4}:){2,7}[0-9a-f]{0,4}(?:\d{1,3}(?:\.\d{1,3}){3})?(?:%[\w.-]+)?(?![\w:])/dgi, {
        accept: value => {
            try {
                new URL('http://[' + value.split('%')[0] + ']/');
                return true;
            } catch {
                return false;
            }
        }
    });
    match('URL', /\b(?:https?|ftp|smb):\/\/[^\s<>"']+/dgi);
    match('HOST', /\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.){1,12}(?:com|org|net|edu|gov|mil|io|dev|cloud|co|us|uk|ca|au|local|internal|corp|lan|onion|example)\b/dgi);
    match('PATH', /(?:\b[A-Z]:[\\/]Users[\\/]|\\\\[^\s\\"'<>|]+\\|\/(?:home|Users)\/)[^\r\n"'<>|]*?(?=[ \t]{2}|[;,)]|$|\r?\n)/dgim);
    match('ACCOUNT', /(?<![\w\\])[A-Z][A-Z0-9_.-]{1,30}\\[A-Za-z0-9_.@$-]+(?![\\\w])/dg);
    match('ID', /\b[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\b|\b(?:INC|REQ|RITM|SR|CHG|CASE)[- ]?\d{4,}\b/dgi);
    match('ID', /\b(?:ticket|account|employee|order|invoice|asset|tenant|serial)[ \t]*(?:id|number|no\.?)?[ \t]*[=: #][ \t]*["']?([A-Z0-9][A-Z0-9_-]*\d[A-Z0-9_-]*)\b/dgi, { groups: [1], reuse: true });
    match('ACCOUNT', /\b(?:user(?:[ _-]?name)?|login|host(?:[ _-]?name)?|server|computer(?:[ _-]?name)?|device[ _-]?name|domain)["']?[ \t]*[:=][ \t]*["']?([\p{L}\p{N}][\p{L}\p{N}_.@\\$-]*)/dgiu, { groups: [1], reuse: true });
    match('ADDRESS', /\b\d{1,7}[ \t]+(?:[\p{L}\p{N}.'’#-]+[ \t]+){1,6}(?:street|st|avenue|ave|road|rd|boulevard|blvd|drive|dr|lane|ln|court|ct|way|place|pl|circle|cir|parkway|pkwy)\b\.?(?:[ \t,]+(?:apt|suite|unit|#)\.?[ \t]*[\w-]+)?(?:,[ \t]*[\p{L} .'-]{1,48},?[ \t]+[a-z]{2}[ \t]+\d{5}(?:-\d{4})?)?/dgiu);
    match('ADDRESS', /(?:^|[,{])[ \t]*["']?(?:street|billing|mailing|shipping|home)?[ _-]*address["']?[ \t]*[:=][ \t]*["']?([^"\r\n;}]+)/dgim, { groups: [1] });
    match('BIRTH DATE', /\b(?:dob|date[ _-]?of[ _-]?birth|birth[ _-]?date)["']?[ \t]*[:=][ \t]*["']?([^"\r\n,;<>}]+)/dgi, { groups: [1], reuse: true });

    match('NAME', /(?:^|[,{])[ \t]*["']?(?:(?:full|first|last|display|contact|customer|employee)[ _-]*)?name["']?[ \t]*[:=][ \t]*["']?([^"\r\n,;<>}]+)/dgim, { groups: [1], reuse: true });
    match('ORG', /(?:^|[,{])[ \t]*["']?(?:company|client|organization|organisation|customer)["']?[ \t]*[:=][ \t]*["']?([^"\r\n,;<>}]+)/dgim, { groups: [1], reuse: true });
    const name = /\p{Lu}[\p{L}\p{M}'’.-]{0,39}(?:[ \t]+\p{Lu}[\p{L}\p{M}'’.-]{1,39}){0,2}/u;
    const nameContexts = [
        /(?:^|[\n;])[ \t]*(?:[Ff]rom|[Tt]o|[Cc][Cc]|[Bb][Cc][Cc]):[ \t]*["']?(NAME)(?=[ \t]+<|[ \t]*[,\r\n]|$)/u,
        /\b(NAME)["']?[ \t]+(?=<[^<>\s]+@[^<>\s]+>)/u,
        /\b(?:[Hh]i|[Hh]ello|[Dd]ear|[Cc]ontact|[Cc]all|[Ee]mail|[Aa]sk|[Ss]poke (?:with|to))[ \t]+(NAME)(?=[ \t]*[,!:\r\n]|[ \t]+(?:at|about|for|to)\b|$)/u,
        /\b(NAME)[ \t]+(?:reported|said|asked|called|emailed|confirmed|submitted|contacted|replied)\b/u,
        /(?:^|\n)[ \t]*(?:[Tt]hanks|[Rr]egards|[Bb]est|[Ss]incerely),?[ \t]*\r?\n[ \t]*(NAME)(?=[ \t]*\r?$)/u
    ];
    for (const context of nameContexts) {
        match('NAME', new RegExp(context.source.replace('NAME', name.source), 'dgmu'), { groups: [1], reuse: true });
    }

    const tooMany = { title: 'This text has too many details to redact at once', message: 'Start over with a shorter excerpt.' };
    if (discovered.size > 200 || spans.length > 5000) return tooMany;

    // Use context to find a value once, then replace its other standalone occurrences.
    for (const { value, type } of discovered.values()) {
        const term = value.trim();
        if (term.length > 1024) {
            // Long literal values can exceed the browser's regular expression limit.
            for (let start = source.indexOf(term); start !== -1; start = source.indexOf(term, start + term.length)) {
                spans.push({ start, end: start + term.length, type });
            }
        } else {
            const literal = term.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
            match(type, new RegExp('(?<![\\p{L}\\p{N}_])' + literal + '(?![\\p{L}\\p{N}_])', 'dgiu'));
        }
        if (spans.length > 5000) return tooMany;
    }

    // Merge overlaps so a shorter match cannot expose part of a longer one.
    spans.sort((a, b) => a.start - b.start || b.end - a.end);
    const merged = [];
    for (const span of spans) {
        const last = merged.at(-1);
        if (last && span.start < last.end) last.end = Math.max(last.end, span.end);
        else merged.push(span);
    }
    if (!merged.length) {
        return { title: 'No details were redacted', message: startOver };
    }
    const labels = new Map();
    const counts = new Map();
    const replacements = [];
    let text = '';
    let offset = 0;
    for (const { start, end, type } of merged) {
        const key = type + '\0' + source.slice(start, end).toLowerCase();
        if (!labels.has(key)) {
            const next = (counts.get(type) || 0) + 1;
            counts.set(type, next);
            labels.set(key, '[' + type + ' ' + next + ']');
        }
        text += source.slice(offset, start);
        const startInPreview = text.length;
        text += labels.get(key);
        replacements.push({ start: startInPreview, end: text.length });
        offset = end;
    }
    text += source.slice(offset);
    return { text, replacements, count: merged.length };
}

function looksLikePaymentCard(value) {
    const digits = value.replace(/\D/g, '');
    if (/^(\d)\1+$/.test(digits)) return false;
    let sum = 0;
    for (let i = digits.length - 1; i >= 0; i--) {
        let digit = Number(digits[i]);
        if ((digits.length - 1 - i) % 2) digit *= 2;
        sum += digit > 9 ? digit - 9 : digit;
    }
    return sum % 10 === 0;
}
