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

function stripEndPeriod(str) {
  return str.replace(/[.]+$/, '').trim();
}

function msg(zhTW, zhCN, en) {
  return { 'zh-TW': zhTW, 'zh-CN': zhCN, en };
}

export function gradeAnswer(question, rawUserAnswer) {
  const acceptedAnswers = JSON.parse(question.accepted_answers_json || '[]');
  const userAnswer = String(rawUserAnswer ?? '').trim();

  if (!userAnswer) {
    return {
      isCorrect: false,
      feedbackNote: msg('未作答。', '未作答。', 'Not answered.'),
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
    const normUser = normalizeSpaces(userAnswer);
    const exactMatch = acceptedAnswers.some(
      (ans) => normalizeSpaces(ans).toLowerCase() === normUser.toLowerCase()
    );
    if (exactMatch) {
      return {
        isCorrect: true,
        feedbackNote: msg(
          '語序與逗號位置完全正確！',
          '语序和逗号位置完全正确！',
          'Word order and comma placement are spot on!'
        ),
      };
    }
    const userNoComma = normUser.replace(/,/g, '').replace(/\s+/g, ' ').toLowerCase();
    const commaIssue = acceptedAnswers.some(
      (ans) => normalizeSpaces(ans).replace(/,/g, '').replace(/\s+/g, ' ').toLowerCase() === userNoComma
    );
    if (commaIssue) {
      const expectsComma = acceptedAnswers.some((ans) => ans.includes(','));
      return {
        isCorrect: false,
        feedbackNote: expectsComma
          ? msg(
              '語序對了，但缺少逗號！記住：從句在前時，中間必須加逗號。',
              '语序对了，但缺少逗号！记住：从句在前时，中间必须加逗号。',
              'Right word order, but missing a comma! Remember: use a comma when the dependent clause comes first.'
            )
          : msg(
              '語序對了，但多加了逗號！記住：主句在前接 because/when/if 等從句時，中間不要加逗號。',
              '语序对了，但多加了逗号！记住：主句在前接 because/when/if 等从句时，中间不要加逗号。',
              'Right word order, but extra comma! Remember: no comma is needed before because/when/if when the main clause comes first.'
            ),
      };
    }
    return {
      isCorrect: false,
      feedbackNote: msg(
        '請核對分句先後順序與逗號位置。',
        '请核对分句先后顺序和逗号位置。',
        'Please double-check the clause order and comma placement.'
      ),
    };
  }

  if (type === 'sentence_combine') {
    const normUser = normalizeSpaces(userAnswer);
    const normUserNoDot = stripEndPeriod(normUser).toLowerCase();

    const exactMatch = acceptedAnswers.some(
      (ans) => stripEndPeriod(normalizeSpaces(ans)).toLowerCase() === normUserNoDot
    );
    if (exactMatch) {
      const missingDot = !normUser.endsWith('.');
      return {
        isCorrect: true,
        feedbackNote: missingDot
          ? msg(
              '語意與標點結構正確！（小提醒：正式寫作記得補上句尾句號 "."）',
              '语义和标点结构正确！（小提醒：正式写作记得补上句尾句号 "."）',
              'Great meaning and structure! (Tip: remember to end formal sentences with a period ".")'
            )
          : msg('完全正確，結構清晰！', '完全正确，结构清晰！', 'Perfect sentence and structure!'),
      };
    }

    const userNoComma = normUserNoDot.replace(/,/g, '').replace(/\s+/g, ' ');
    const commaOnlyDiff = acceptedAnswers.some(
      (ans) =>
        stripEndPeriod(normalizeSpaces(ans)).toLowerCase().replace(/,/g, '').replace(/\s+/g, ' ') ===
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
              'Right clauses and conjunction, but watch the comma: usually no comma before because/when/if/unless when the main clause comes first!'
            )
          : msg(
              '主幹和連接詞選對了，但缺少逗號！從句放句首或用 , or / , and 連接兩個獨立主句時，必須加逗號。',
              '主干和连词选对了，但缺少逗号！从句放在句首或用 , or / , and 连接两个独立主句时，必须加逗号。',
              'Right clauses and conjunction, but missing a comma! Add a comma after a front dependent clause or before coordinating conjunctions (, or / , and) joining two independent clauses.'
            ),
      };
    }

    return {
      isCorrect: false,
      feedbackNote: msg(
        '請對照參考答案，重點檢查：連接詞邏輯是否準確、分句順序與逗號是否規範。',
        '请对照参考答案，重点检查：连词逻辑是否准确、分句顺序与逗号是否规范。',
        'Compare with the model answers: check the conjunction logic, clause order, and comma rules.'
      ),
    };
  }

  const isCorrect = acceptedAnswers.some(
    (ans) => normalizeSpaces(ans).toLowerCase() === normalizeSpaces(userAnswer).toLowerCase()
  );
  return { isCorrect, feedbackNote: '' };
}
