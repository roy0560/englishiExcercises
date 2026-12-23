function normalizeSpaces(str) {
  return String(str ?? '')
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/，/g, ',')
    .replace(/。/g, '.')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;!?])/g, '$1')
    .replace(/,([^\s])/g, ', $1')
    .trim();
}

function stripEndPunct(str) {
  return str.replace(/[.?!]+$/, '').trim();
}

function msg(zhTW, zhCN, en, ja, th) {
  return { 'zh-TW': zhTW, 'zh-CN': zhCN, en, ja, th };
}

const NUM_WORD_TO_DIGIT = {
  zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5',
  six: '6', seven: '7', eight: '8', nine: '9', ten: '10',
  eleven: '11', twelve: '12', thirteen: '13', fourteen: '14', fifteen: '15',
  sixteen: '16', seventeen: '17', eighteen: '18', nineteen: '19',
  twenty: '20', thirty: '30', forty: '40', fifty: '50', sixty: '60',
  seventy: '70', eighty: '80', ninety: '90', hundred: '100',
};

const WORD_ALIASES = {
  ok: 'okay',
  okay: 'okay',
  am: 'am',
  pm: 'pm',
  tv: 'tv',
  mr: 'mr',
  mrs: 'mrs',
  ms: 'ms',
  dr: 'dr',
  umm: 'um',
  uhh: 'uh',
  hmm: 'hm',
  mmm: 'mm',
  center: 'center',
  centre: 'center',
  color: 'color',
  colour: 'color',
  favorite: 'favorite',
  favourite: 'favorite',
  traveled: 'traveled',
  travelled: 'traveled',
  canceled: 'canceled',
  cancelled: 'canceled',
};

function expandDictationTokens(str) {
  const cleaned = String(str ?? '')
    .replace(/[’‘`]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\*+/g, '')
    .replace(/([A-Za-z])\.([A-Za-z])\./g, '$1$2') // a.m. -> am, p.m. -> pm, U.S. -> US
    .replace(/(?<=\d),(?=\d{3}\b)/g, '') // $4,099 -> $4099
    .replace(/\.{2,}|…/g, ' ') // ellipsis as pause separator
    .replace(/—|–/g, ' ')
    .replace(/\$([0-9]+(?:\.[0-9]+)?)/g, '$1 dollars')
    .replace(/(?<=[A-Za-z0-9])-(?=[A-Za-z0-9])/g, ' ')
    .trim();

  if (!cleaned) return [];
  const rawParts = cleaned.split(/\s+/);
  const out = [];
  for (const raw of rawParts) {
    const stripped = raw.replace(/^[^A-Za-z0-9']+|[^A-Za-z0-9']+$/g, '');
    if (!stripped) continue;
    let key = stripped.toLowerCase().replace(/'/g, '');
    if (NUM_WORD_TO_DIGIT[key]) key = NUM_WORD_TO_DIGIT[key];
    if (WORD_ALIASES[key]) key = WORD_ALIASES[key];
    out.push({ display: raw, clean: stripped, key });
  }
  return out;
}

function buildMaskedHint(cleanWord, hintLevel) {
  const len = cleanWord.length;
  if (hintLevel <= 0) return '_____';
  if (hintLevel === 1) return `${'_'.repeat(Math.min(len, 10))} (${len})`;
  if (hintLevel === 2) {
    if (len <= 1) return cleanWord;
    if (len <= 3) return cleanWord[0] + '_'.repeat(len - 1);
    return cleanWord[0] + '_'.repeat(len - 2) + cleanWord[len - 1];
  }
  // hintLevel >= 3: reveal ~55% of letters
  if (len <= 2) return cleanWord;
  if (len <= 4) return cleanWord.slice(0, 2) + '_'.repeat(len - 2);
  const lead = Math.ceil(len * 0.45);
  return cleanWord.slice(0, lead) + '_'.repeat(Math.max(1, len - lead - 1)) + cleanWord[len - 1];
}

export function gradeDictation(expectedSentence, rawUserAnswer, hintLevel = 0) {
  const targetTokens = expandDictationTokens(expectedSentence);
  const userTokens = expandDictationTokens(rawUserAnswer);
  const m = targetTokens.length;
  const n = userTokens.length;

  // LCS DP table
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (targetTokens[i].key === userTokens[j].key) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const matchedTarget = new Set();
  const matchedUser = new Set();
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (targetTokens[i].key === userTokens[j].key) {
      matchedTarget.add(i);
      matchedUser.add(j);
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i++;
    } else {
      j++;
    }
  }

  const matchedWords = matchedTarget.size;
  const wrongTyped = [];
  for (let u = 0; u < n; u++) {
    if (!matchedUser.has(u)) wrongTyped.push(userTokens[u].clean);
  }

  const isCorrect = m > 0 && matchedWords === m && wrongTyped.length === 0;
  const accuracyPercent =
    m === 0 ? 100 : Math.max(0, Math.min(100, Math.round((matchedWords / Math.max(m, n)) * 100)));

  const slots = targetTokens.map((tok, idx) =>
    matchedTarget.has(idx)
      ? { status: 'match', text: tok.display }
      : {
          status: 'miss',
          wordLength: tok.clean.length,
          hint: buildMaskedHint(tok.clean, hintLevel),
        }
  );

  return {
    isCorrect,
    accuracyPercent,
    matchedWords,
    totalWords: m,
    wrongTyped,
    slots,
  };
}

export function gradeAnswer(question, rawUserAnswer) {
  const acceptedAnswers = JSON.parse(question.accepted_answers_json || '[]');
  const userAnswer = String(rawUserAnswer ?? '').trim();

  if (!userAnswer) {
    return {
      isCorrect: false,
      feedbackNote: msg('未作答。', '未作答。', 'Not answered.', '未回答です。', 'ยังไม่ได้ตอบ'),
    };
  }

  const type = question.type;

  if (type === 'listening_dictation') {
    const primary = acceptedAnswers[0] || '';
    const best = acceptedAnswers.reduce((acc, candidate) => {
      const r = gradeDictation(candidate, userAnswer, 0);
      if (!acc || r.accuracyPercent > acc.accuracyPercent || (r.isCorrect && !acc.isCorrect)) {
        return r;
      }
      return acc;
    }, null) || gradeDictation(primary, userAnswer, 0);

    return {
      isCorrect: best.isCorrect,
      feedbackNote: best.isCorrect
        ? msg(
            '聽寫 100% 完全正確！',
            '听写 100% 完全正确！',
            '100% exact dictation match!',
            'ディクテーション100%完璧です！',
            'เขียนตามคำบอกถูกต้อง 100%!'
          )
        : msg(
            `本句聽寫準確率 ${best.accuracyPercent}%（${best.matchedWords}/${best.totalWords} 個單字正確）。`,
            `本句听写准确率 ${best.accuracyPercent}%（${best.matchedWords}/${best.totalWords} 词正确）。`,
            `Dictation accuracy: ${best.accuracyPercent}% (${best.matchedWords}/${best.totalWords} words matched).`,
            `正答率 ${best.accuracyPercent}%（${best.matchedWords}/${best.totalWords} 語一致）。`,
            `ความแม่นยำ ${best.accuracyPercent}% (ถูก ${best.matchedWords}/${best.totalWords} คำ)`
          ),
    };
  }

  if (type === 'single_choice' || type === 'category_match' || type === 'error_correction') {
    const isCorrect = acceptedAnswers.some(
      (ans) => ans.trim().toLowerCase() === userAnswer.toLowerCase()
    );
    return { isCorrect, feedbackNote: '' };
  }

  if (type === 'fill_blank') {
    const normUser = normalizeSpaces(userAnswer).replace(/[.,!?;:]+$/g, '').toLowerCase();
    const isCorrect = acceptedAnswers.some(
      (ans) => normalizeSpaces(ans).replace(/[.,!?;:]+$/g, '').toLowerCase() === normUser
    );
    return { isCorrect, feedbackNote: '' };
  }

  if (type === 'clause_order') {
    const normUser = stripEndPunct(normalizeSpaces(userAnswer));
    const exactMatch = acceptedAnswers.some(
      (ans) => stripEndPunct(normalizeSpaces(ans)).toLowerCase() === normUser.toLowerCase()
    );
    if (exactMatch) {
      return {
        isCorrect: true,
        feedbackNote: msg(
          '語序、選詞與標點完全正確！',
          '语序、选词和标点完全正确！',
          'Word order, grammar choice, and punctuation are spot on!',
          '語順・語句選択・句読点すべて完璧です！',
          'ลำดับคำ การเลือกไวยากรณ์ และเครื่องหมายวรรคตอนถูกต้องสมบูรณ์!'
        ),
      };
    }
    const userNoComma = normUser.replace(/,/g, '').replace(/\s+/g, ' ').toLowerCase();
    const commaIssue = acceptedAnswers.some(
      (ans) =>
        stripEndPunct(normalizeSpaces(ans)).replace(/,/g, '').replace(/\s+/g, ' ').toLowerCase() ===
        userNoComma
    );
    if (commaIssue) {
      const expectsComma = acceptedAnswers.some((ans) => ans.includes(','));
      return {
        isCorrect: false,
        feedbackNote: expectsComma
          ? msg(
              '語序對了，但缺少逗號！記住：從屬子句在前時，中間必須加逗號。',
              '语序对了，但缺少逗号！记住：从句在前时，中间必须加逗号。',
              'Right word order, but missing a comma! Remember: use a comma when the dependent clause comes first.',
              '語順は合っていますが、カンマが抜けています！従属節が先に来るときはカンマが必要です。',
              'เรียงประโยคถูกแล้ว แต่ขาดเครื่องหมายจุลภาค! จำไว้ว่าเมื่ออนุประโยคอยู่ข้างหน้า ต้องใส่จุลภาคคั่นเสมอ'
            )
          : msg(
              '語序對了，但多加了逗號！記住：主要子句在前接 because/when/if 等從屬子句時，中間不要加逗號。',
              '语序对了，但多加了逗号！记住：主句在前接 because/when/if 等从句时，中间不要加逗号。',
              'Right word order, but extra comma! Remember: no comma is needed before because/when/if when the main clause comes first.',
              '語順は合っていますが、不要なカンマが入っています！主節が先に来るとき、because/when/if などの前にカンマは不要です。',
              'เรียงประโยคถูกแล้ว แต่ใส่จุลภาคเกินมา! เมื่อประโยคหลักอยู่ข้างหน้า ไม่ต้องใส่จุลภาคก่อน because/when/if'
            ),
      };
    }
    return {
      isCorrect: false,
      feedbackNote: msg(
        '請核對詞塊先後順序與標點位置。',
        '请核对词块先后顺序和标点位置。',
        'Please double-check the block order and punctuation.',
        '語句の順番と句読点の位置をもう一度確認してください。',
        'กรุณาตรวจสอบลำดับคำและเครื่องหมายวรรคตอนอีกครั้ง'
      ),
    };
  }

  if (type === 'sentence_combine') {
    const normUser = normalizeSpaces(userAnswer);
    const normUserNoEnd = stripEndPunct(normUser).toLowerCase();

    const exactMatch = acceptedAnswers.some(
      (ans) => stripEndPunct(normalizeSpaces(ans)).toLowerCase() === normUserNoEnd
    );
    if (exactMatch) {
      const expectsQ = acceptedAnswers[0]?.trim().endsWith('?');
      const missingEnd = expectsQ ? !normUser.endsWith('?') : !/[.!?]$/.test(normUser);
      return {
        isCorrect: true,
        feedbackNote: missingEnd
          ? expectsQ
            ? msg(
                '句型與語意完全正確！（小提醒：疑問句結尾記得補上問號 "?"）',
                '句型与语义完全正确！（小提醒：疑问句结尾记得补上问号 "?"）',
                'Great sentence! (Tip: remember to end questions with a question mark "?")',
                '文構造も意味も完璧です！（ポイント：疑問文の文末には "?" を忘れずに）',
                'โครงสร้างและความหมายถูกต้อง! (เคล็ดลับ: อย่าลืมใส่เครื่องหมายคำถาม "?" ท้ายประโยคคำถาม)'
              )
            : msg(
                '語意與標點結構正確！（小提醒：正式寫作記得補上句尾句號 "."）',
                '语义和标点结构正确！（小提醒：正式写作记得补上句尾句号 "."）',
                'Great meaning and structure! (Tip: remember to end formal sentences with a period ".")',
                '意味も文構造もバッチリです！（ポイント：文末のピリオド "." も忘れずに）',
                'ความหมายและโครงสร้างถูกต้อง! (เคล็ดลับ: อย่าลืมใส่จุด "." ท้ายประโยคในการเขียนทางการ)'
              )
          : msg(
              '完全正確，結構清晰！',
              '完全正确，结构清晰！',
              'Perfect sentence and structure!',
              '完璧な文構造です！',
              'ถูกต้องสมบูรณ์และโครงสร้างชัดเจน!'
            ),
      };
    }

    const userNoComma = normUserNoEnd.replace(/,/g, '').replace(/\s+/g, ' ');
    const commaOnlyDiff = acceptedAnswers.some(
      (ans) =>
        stripEndPunct(normalizeSpaces(ans)).toLowerCase().replace(/,/g, '').replace(/\s+/g, ' ') ===
        userNoComma
    );
    if (commaOnlyDiff) {
      const userHasComma = normUser.includes(',');
      return {
        isCorrect: false,
        feedbackNote: userHasComma
          ? msg(
              '主要子句和連接詞都選對了，但注意標點：主要子句在前時，because/when/if/unless 前通常不要加逗號！',
              '主干和连词选对了，但注意标点：主句在前时，because/when/if/unless 前通常不要加逗号！',
              'Right clauses and conjunction, but watch the comma: usually no comma before because/when/if/unless when the main clause comes first!',
              '節と接続詞は合っていますが、カンマに注意！主節が先に来るとき、because/when/if/unless の前には通常カンマを置きません。',
              'เลือกประโยคและคำสันธานถูกแล้ว แต่ระวังจุลภาค: เมื่อประโยคหลักอยู่ข้างหน้า ปกติไม่ใส่จุลภาคหน้า because/when/if/unless!'
            )
          : msg(
              '主要子句和連接詞都選對了，但缺少逗號！從屬子句放句首或用 , or / , and 連接兩個獨立子句時，必須加逗號。',
              '主干和连词选对了，但缺少逗号！从句放在句首或用 , or / , and 连接两个独立主句时，必须加逗号。',
              'Right clauses and conjunction, but missing a comma! Add a comma after a front dependent clause or before coordinating conjunctions (, or / , and) joining two independent clauses.',
              '節と接続詞は合っていますが、カンマが抜けています！従属節が文頭に来るときや、2つの独立節を , or / , and でつなぐときはカンマが必要です。',
              'เลือกประโยคและคำสันธานถูกแล้ว แต่ขาดจุลภาค! ต้องใส่จุลภาคหลังอนุประโยคที่อยู่ต้นประโยค หรือหน้า , or / , and เมื่อเชื่อมประโยคหลักสองประโยค'
            ),
      };
    }

    return {
      isCorrect: false,
      feedbackNote: msg(
        '請對照參考答案，重點檢查文法結構、時態拼字與標點是否正確。',
        '请对照参考答案，重点检查语法结构、时态拼写与标点是否规范。',
        'Compare with the model answers: check grammar structure, tense/spelling, and punctuation.',
        '解答例と見比べて、文法構造・時制やスペル・句読点を確認しましょう。',
        'เปรียบเทียบกับคำตอบตัวอย่าง แล้วตรวจดูโครงสร้างไวยากรณ์ กาล การสะกด และเครื่องหมายวรรคตอน'
      ),
    };
  }

  const isCorrect = acceptedAnswers.some(
    (ans) => normalizeSpaces(ans).toLowerCase() === normalizeSpaces(userAnswer).toLowerCase()
  );
  return { isCorrect, feedbackNote: '' };
}
