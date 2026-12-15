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
              '語序對了，但缺少逗號！記住：從句在前時，中間必須加逗號。',
              '语序对了，但缺少逗号！记住：从句在前时，中间必须加逗号。',
              'Right word order, but missing a comma! Remember: use a comma when the dependent clause comes first.',
              '語順は合っていますが、カンマが抜けています！従属節が先に来るときはカンマが必要です。',
              'เรียงประโยคถูกแล้ว แต่ขาดเครื่องหมายจุลภาค! จำไว้ว่าเมื่ออนุประโยคอยู่ข้างหน้า ต้องใส่จุลภาคคั่นเสมอ'
            )
          : msg(
              '語序對了，但多加了逗號！記住：主句在前接 because/when/if 等從句時，中間不要加逗號。',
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
              '主幹和連接詞選對了，但注意標點：主句在前時，because/when/if/unless 前通常不要加逗號！',
              '主干和连词选对了，但注意标点：主句在前时，because/when/if/unless 前通常不要加逗号！',
              'Right clauses and conjunction, but watch the comma: usually no comma before because/when/if/unless when the main clause comes first!',
              '節と接続詞は合っていますが、カンマに注意！主節が先に来るとき、because/when/if/unless の前には通常カンマを置きません。',
              'เลือกประโยคและคำสันธานถูกแล้ว แต่ระวังจุลภาค: เมื่อประโยคหลักอยู่ข้างหน้า ปกติไม่ใส่จุลภาคหน้า because/when/if/unless!'
            )
          : msg(
              '主幹和連接詞選對了，但缺少逗號！從句放句首或用 , or / , and 連接兩個獨立主句時，必須加逗號。',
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
        '請對照參考答案，重點檢查語法結構、時態拼寫與標點是否規範。',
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
