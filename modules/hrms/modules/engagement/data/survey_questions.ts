/**
 * Question bank — the questions for the 5 seed templates. Each
 * question is tagged with a `driverCode` so the engagement-score
 * aggregator can roll up by driver.
 *
 * Q12-style questions are paraphrased to avoid Gallup trademark
 * issues while preserving the underlying construct (the proven
 * engagement-driver dimensions, not the verbatim wording).
 */
export default {
  model: 'hr_survey_questions',
  noupdate: false,
  records: [
    // ─── eNPS ────────────────────────────────────────────────────────
    { xmlid: 'hreng.q_enps_main', templateId: 'ref:hreng.tpl_enps', code: 'enps_main', sequence: 10, questionText: 'On a scale of 0 to 10, how likely are you to recommend this company as a great place to work?', questionKind: 'enps_scale_0_10', isRequired: true, driverCode: 'culture', weight: 100, isFavourable: true, isBenchmarkQuestion: true },
    { xmlid: 'hreng.q_enps_why',  templateId: 'ref:hreng.tpl_enps', code: 'enps_why',  sequence: 20, questionText: "What's the main reason for your score?", questionKind: 'text_long', isRequired: false, driverCode: 'culture', weight: 0 },

    // ─── Quarterly pulse (8 questions) ───────────────────────────────
    { xmlid: 'hreng.q_pulse_manager',     templateId: 'ref:hreng.tpl_pulse', code: 'manager',     sequence: 10, questionText: 'My manager supports me in being successful at my job.',                           questionKind: 'likert_1_5', isRequired: true, driverCode: 'manager_effectiveness', weight: 12.5 },
    { xmlid: 'hreng.q_pulse_growth',      templateId: 'ref:hreng.tpl_pulse', code: 'growth',      sequence: 20, questionText: 'I have meaningful opportunities to grow and develop here.',                       questionKind: 'likert_1_5', isRequired: true, driverCode: 'growth_development',    weight: 12.5 },
    { xmlid: 'hreng.q_pulse_recognition', templateId: 'ref:hreng.tpl_pulse', code: 'recognition', sequence: 30, questionText: 'I am recognised for the good work I do.',                                          questionKind: 'likert_1_5', isRequired: true, driverCode: 'recognition',           weight: 12.5 },
    { xmlid: 'hreng.q_pulse_purpose',     templateId: 'ref:hreng.tpl_pulse', code: 'purpose',     sequence: 40, questionText: 'My work contributes to a meaningful purpose.',                                    questionKind: 'likert_1_5', isRequired: true, driverCode: 'purpose_meaning',       weight: 12.5 },
    { xmlid: 'hreng.q_pulse_workload',    templateId: 'ref:hreng.tpl_pulse', code: 'workload',    sequence: 50, questionText: 'My workload is sustainable.',                                                     questionKind: 'likert_1_5', isRequired: true, driverCode: 'workload',              weight: 12.5 },
    { xmlid: 'hreng.q_pulse_wellbeing',   templateId: 'ref:hreng.tpl_pulse', code: 'wellbeing',   sequence: 60, questionText: 'I am able to look after my wellbeing while doing my job.',                       questionKind: 'likert_1_5', isRequired: true, driverCode: 'wellbeing',             weight: 12.5 },
    { xmlid: 'hreng.q_pulse_peers',       templateId: 'ref:hreng.tpl_pulse', code: 'peers',       sequence: 70, questionText: 'I can trust the people I work most closely with.',                                questionKind: 'likert_1_5', isRequired: true, driverCode: 'peer_relationships',    weight: 12.5 },
    { xmlid: 'hreng.q_pulse_open_text',   templateId: 'ref:hreng.tpl_pulse', code: 'open_text',   sequence: 80, questionText: "What's one thing we should keep doing, and one thing we should change?",        questionKind: 'text_long',  isRequired: false, driverCode: 'culture',              weight: 0 },

    // ─── Q12-style annual (12 questions) ─────────────────────────────
    { xmlid: 'hreng.q12_01',  templateId: 'ref:hreng.tpl_q12', code: 'q12_01',  sequence: 10,  questionText: 'I know what is expected of me at work.',                                                                   questionKind: 'likert_1_5', isRequired: true, driverCode: 'communication',         weight: 8.33 },
    { xmlid: 'hreng.q12_02',  templateId: 'ref:hreng.tpl_q12', code: 'q12_02',  sequence: 20,  questionText: 'I have the tools and resources I need to do my work well.',                                                questionKind: 'likert_1_5', isRequired: true, driverCode: 'tools_resources',       weight: 8.33 },
    { xmlid: 'hreng.q12_03',  templateId: 'ref:hreng.tpl_q12', code: 'q12_03',  sequence: 30,  questionText: 'I have the opportunity to do what I do best every day.',                                                  questionKind: 'likert_1_5', isRequired: true, driverCode: 'autonomy',              weight: 8.33 },
    { xmlid: 'hreng.q12_04',  templateId: 'ref:hreng.tpl_q12', code: 'q12_04',  sequence: 40,  questionText: 'In the past week, I received recognition or praise for doing good work.',                                 questionKind: 'likert_1_5', isRequired: true, driverCode: 'recognition',           weight: 8.33 },
    { xmlid: 'hreng.q12_05',  templateId: 'ref:hreng.tpl_q12', code: 'q12_05',  sequence: 50,  questionText: 'My manager, or someone here, seems to care about me as a person.',                                       questionKind: 'likert_1_5', isRequired: true, driverCode: 'manager_effectiveness', weight: 8.33 },
    { xmlid: 'hreng.q12_06',  templateId: 'ref:hreng.tpl_q12', code: 'q12_06',  sequence: 60,  questionText: 'There is someone at work who encourages my development.',                                                  questionKind: 'likert_1_5', isRequired: true, driverCode: 'growth_development',    weight: 8.33 },
    { xmlid: 'hreng.q12_07',  templateId: 'ref:hreng.tpl_q12', code: 'q12_07',  sequence: 70,  questionText: 'My opinions count at work.',                                                                                questionKind: 'likert_1_5', isRequired: true, driverCode: 'inclusion',             weight: 8.33 },
    { xmlid: 'hreng.q12_08',  templateId: 'ref:hreng.tpl_q12', code: 'q12_08',  sequence: 80,  questionText: "The mission of this company makes me feel my job is important.",                                          questionKind: 'likert_1_5', isRequired: true, driverCode: 'purpose_meaning',       weight: 8.33 },
    { xmlid: 'hreng.q12_09',  templateId: 'ref:hreng.tpl_q12', code: 'q12_09',  sequence: 90,  questionText: 'My colleagues are committed to doing quality work.',                                                       questionKind: 'likert_1_5', isRequired: true, driverCode: 'peer_relationships',    weight: 8.33 },
    { xmlid: 'hreng.q12_10',  templateId: 'ref:hreng.tpl_q12', code: 'q12_10',  sequence: 100, questionText: 'I have a close friend at work.',                                                                            questionKind: 'likert_1_5', isRequired: true, driverCode: 'peer_relationships',    weight: 8.33 },
    { xmlid: 'hreng.q12_11',  templateId: 'ref:hreng.tpl_q12', code: 'q12_11',  sequence: 110, questionText: 'In the last six months, someone has talked to me about my progress.',                                     questionKind: 'likert_1_5', isRequired: true, driverCode: 'growth_development',    weight: 8.33 },
    { xmlid: 'hreng.q12_12',  templateId: 'ref:hreng.tpl_q12', code: 'q12_12',  sequence: 120, questionText: 'In the past year, I had opportunities at work to learn and grow.',                                         questionKind: 'likert_1_5', isRequired: true, driverCode: 'growth_development',    weight: 8.33 },

    // ─── New-hire 30-day ─────────────────────────────────────────────
    { xmlid: 'hreng.q_onb30_clarity',     templateId: 'ref:hreng.tpl_onboarding_30', code: 'onb30_clarity',     sequence: 10, questionText: 'I have a clear understanding of what is expected of me.',          questionKind: 'likert_1_5', isRequired: true, driverCode: 'communication',         weight: 20 },
    { xmlid: 'hreng.q_onb30_welcome',     templateId: 'ref:hreng.tpl_onboarding_30', code: 'onb30_welcome',     sequence: 20, questionText: 'I felt genuinely welcomed in my first weeks.',                       questionKind: 'likert_1_5', isRequired: true, driverCode: 'culture',              weight: 20 },
    { xmlid: 'hreng.q_onb30_tools',       templateId: 'ref:hreng.tpl_onboarding_30', code: 'onb30_tools',       sequence: 30, questionText: 'I have the tools and access I need to do my job.',                  questionKind: 'likert_1_5', isRequired: true, driverCode: 'tools_resources',      weight: 20 },
    { xmlid: 'hreng.q_onb30_manager',     templateId: 'ref:hreng.tpl_onboarding_30', code: 'onb30_manager',     sequence: 40, questionText: 'My manager has been actively supporting my onboarding.',            questionKind: 'likert_1_5', isRequired: true, driverCode: 'manager_effectiveness',weight: 20 },
    { xmlid: 'hreng.q_onb30_open',        templateId: 'ref:hreng.tpl_onboarding_30', code: 'onb30_open',        sequence: 50, questionText: "What's one thing that would make your first 90 days more successful?", questionKind: 'text_long', isRequired: false, driverCode: 'culture',              weight: 0 },

    // ─── Manager effectiveness (10 questions) ────────────────────────
    { xmlid: 'hreng.qme_01', templateId: 'ref:hreng.tpl_manager_effectiveness', code: 'me_01', sequence: 10, questionText: 'My manager sets clear expectations.',                              questionKind: 'likert_1_5', isRequired: true, driverCode: 'manager_effectiveness', weight: 10 },
    { xmlid: 'hreng.qme_02', templateId: 'ref:hreng.tpl_manager_effectiveness', code: 'me_02', sequence: 20, questionText: 'My manager gives me feedback I can act on.',                       questionKind: 'likert_1_5', isRequired: true, driverCode: 'manager_effectiveness', weight: 10 },
    { xmlid: 'hreng.qme_03', templateId: 'ref:hreng.tpl_manager_effectiveness', code: 'me_03', sequence: 30, questionText: 'My manager recognises good work.',                                 questionKind: 'likert_1_5', isRequired: true, driverCode: 'recognition',           weight: 10 },
    { xmlid: 'hreng.qme_04', templateId: 'ref:hreng.tpl_manager_effectiveness', code: 'me_04', sequence: 40, questionText: 'My manager supports my career development.',                       questionKind: 'likert_1_5', isRequired: true, driverCode: 'growth_development',    weight: 10 },
    { xmlid: 'hreng.qme_05', templateId: 'ref:hreng.tpl_manager_effectiveness', code: 'me_05', sequence: 50, questionText: 'My manager makes time for me.',                                    questionKind: 'likert_1_5', isRequired: true, driverCode: 'manager_effectiveness', weight: 10 },
    { xmlid: 'hreng.qme_06', templateId: 'ref:hreng.tpl_manager_effectiveness', code: 'me_06', sequence: 60, questionText: 'My manager removes obstacles that get in my way.',                 questionKind: 'likert_1_5', isRequired: true, driverCode: 'manager_effectiveness', weight: 10 },
    { xmlid: 'hreng.qme_07', templateId: 'ref:hreng.tpl_manager_effectiveness', code: 'me_07', sequence: 70, questionText: 'My manager trusts me to do my job.',                               questionKind: 'likert_1_5', isRequired: true, driverCode: 'autonomy',              weight: 10 },
    { xmlid: 'hreng.qme_08', templateId: 'ref:hreng.tpl_manager_effectiveness', code: 'me_08', sequence: 80, questionText: 'My manager cares about my wellbeing.',                             questionKind: 'likert_1_5', isRequired: true, driverCode: 'wellbeing',             weight: 10 },
    { xmlid: 'hreng.qme_09', templateId: 'ref:hreng.tpl_manager_effectiveness', code: 'me_09', sequence: 90, questionText: 'My manager creates an inclusive environment on our team.',         questionKind: 'likert_1_5', isRequired: true, driverCode: 'inclusion',             weight: 10 },
    { xmlid: 'hreng.qme_10', templateId: 'ref:hreng.tpl_manager_effectiveness', code: 'me_10', sequence: 100, questionText: "What's one thing your manager could do differently to make your team more successful?", questionKind: 'text_long', isRequired: false, driverCode: 'manager_effectiveness', weight: 0 },
  ],
}
