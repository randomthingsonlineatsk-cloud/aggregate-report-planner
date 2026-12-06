// Lesson 1 and its quiz. Regulation and guideline names are real; products and dates are fictional.
export interface Lesson { id: string; title: string; minutes: number; sections: { heading: string; paras: string[] }[] }
export interface Question { id: string; lesson?: string; q: string; options: string[]; answer: number; why: string }

export const LESSONS: Lesson[] = [{
  id: 'L1', title: 'Which report, when', minutes: 12,
  sections: [
    { heading: 'Birth dates set the clock', paras: [
      'Every periodic safety report covers an interval that ends on a data lock point (DLP), and the DLPs follow a birth date. The international birth date (IBD) is the date of the first marketing approval anywhere; the PBRER follows it (ICH E2C(R2)). The development international birth date (DIBD) is the date of the first authorisation of a clinical trial anywhere; the DSUR follows it (ICH E2F), although a sponsor may switch to the IBD once the product is authorised, so that the DSUR and PBRER lock together.',
      'In this app an interval starts on the birth date and its DLP is the day before the anniversary, so intervals join with no gap. Companies also lock on the anniversary itself or on a month end; what matters is that the cycle follows the birth date and leaves no gap.',
    ] },
    { heading: 'The EU: the EURD list decides', paras: [
      'In the EU the list of Union reference dates and frequency of submission of PSURs (the EURD list) fixes, for each active substance, the reference date, how often PSURs are due and the next DLP. It is legally binding (Directive 2001/83/EC, Article 107c), updated every month, and an amendment takes effect 6 months after the list that carries it is published. A PSUR in PBRER format is due 70 days after the DLP for an interval of up to 12 months and 90 days for a longer one, and goes to the PSUR Repository; one assessment (PSUSA) covers every product with the substance.',
    ] },
    { heading: 'The US: PADER, then the PBRER under a waiver', paras: [
      'For a drug approved under an NDA, 21 CFR 314.80(c)(2) asks for a periodic adverse drug experience report (PADER) every quarter for 3 years from US approval, due 30 days after each quarter, then every year, due 60 days after the approval anniversary (21 CFR 600.80 sets the same for biologics: the PAER).',
      'Under FDA\'s November 2016 guidance an applicant can ask for a waiver to submit the PBRER instead, naming its DLP and frequency. When the DLP moves there must be no gap in coverage: the last PADER can overlap the first PBRER, a one-time PADER can cover the gap, or the first PBRER can be extended back by up to 3 months.',
    ] },
    { heading: 'India', paras: [
      'The New Drugs and Clinical Trials Rules, 2019 (Fifth Schedule) ask for a PSUR every 6 months for the first 2 years after approval and every year for the next 2 years, each within 30 calendar days of the end of its period. The Central Licensing Authority may extend the total duration. Trials need status reports at the periodicity the permission sets; the Rules give none, and India asks for no DSUR.',
    ] },
    { heading: 'Development reports', paras: [
      'The DSUR is annual and due 60 days after its DLP (E2F). FDA accepts the DSUR in place of the IND annual report of 21 CFR 312.33, and in the EU the annual safety report under Regulation (EU) 536/2014, Article 43 is a DSUR submitted through CTIS.',
    ] },
    { heading: 'The reference document in force at the start', paras: [
      'A PBRER judges listedness against the core safety information of the CCDS in force at the start of the interval (E2C(R2) section 4), even if a newer CCDS is in force when the report is written; changes during the interval are described in their own section. A DSUR judges expectedness against the reference safety information in effect at the start of the period, region by region (E2F; for EU trials, the CTCG Q&A).',
    ] },
  ],
}, {
  id: 'L2', title: 'Tabulations, exposure, the PADER and the India PSUR', minutes: 12,
  sections: [
    { heading: 'Tabulations', paras: [
      'Aggregate reports count events by system organ class (SOC) and preferred term (PT), for the interval and cumulatively since the birth date, split into serious and non-serious. ICH E2C(R2) asks for cumulative and interval summary tabulations of post-marketing reactions from spontaneous, solicited and literature sources (section 6.3) and a cumulative tabulation of serious adverse events from trials (6.2). Duplicates are removed first, and the dictionary version is stated.',
      'Two arithmetic facts catch most errors: the PTs of a SOC add up to the SOC, and the SOCs add up to the total; and this report\'s cumulative equals the last report\'s cumulative plus this interval. A table that is frozen with its query (interval, filters, dictionary) can be re-run and checked.',
    ] },
    { heading: 'Exposure', paras: [
      'Post-marketing exposure is estimated from sales: units sold × strength ÷ defined daily dose gives patient-days, and patient-days ÷ 365.25 gives patient-years. The DDD and the treatment assumptions are stated in the report, because a different DDD gives a different answer from the same sales. Trial exposure comes from the study data: subjects and person-time by arm.',
    ] },
    { heading: 'The PADER', paras: [
      'Under 21 CFR 314.80(c)(2)(ii) a PADER holds a narrative summary and analysis of the information in the report, an analysis of the 15-day Alert reports submitted during the interval, a history of actions taken since the last report because of adverse drug experiences (labeling changes, studies started), and an index line listing of the individual case safety reports that were not expedited, which are submitted with it. Foreign non-serious reports do not have to be submitted.',
    ] },
    { heading: 'The India PSUR', paras: [
      'The Fifth Schedule of the NDCT Rules, 2019 fixes the headings: title page; introduction; worldwide marketing authorisation status; actions taken for safety reasons; changes to the reference safety information; estimated patient exposure; individual case histories; studies; other information; overall safety evaluation; conclusion; and an appendix with the prescribing information. Every heading is written, even if only to say that nothing happened.',
    ] },
  ],
}, {
  id: 'L3', title: 'The PBRER: signals, risks and benefit-risk', minutes: 14,
  sections: [
    { heading: 'What the PBRER is for', paras: [
      'ICH E2C(R2) turned the old PSUR into a periodic benefit-risk evaluation report: it asks not only what new safety information arrived, but whether the balance of benefits and risks in the approved indications has changed. It has 20 sections and an executive summary; the EU adds a regional appendix (proposed product information, ongoing safety concerns, PASS results, effectiveness of risk minimisation) and the US, when the PBRER replaces the PADER, a list of the US reports and the US labeling changes.',
      'Its reference is the core safety information of the CCDS in force at the start of the interval (section 4); a change during the interval is described there, and later changes after the DLP go to section 14 if they matter.',
    ] },
    { heading: 'Signals and risks', paras: [
      'Section 15 tabulates every signal that was new, ongoing or closed during the interval, with dates and outcome; section 16 evaluates the ones that closed, then reviews each important identified risk, important potential risk and missing information: what the interval added, how the risk is characterised (frequency, severity, reversibility, who is at risk) and whether risk minimisation works. A signal that closes as an important risk changes the RMP (Part II safety specification, Part III pharmacovigilance plan, Part V risk minimisation) and usually the CCDS and the label.',
    ] },
    { heading: 'Benefit-risk', paras: [
      'Section 17 sets out the benefit: the baseline efficacy that supported approval and anything new. Section 18 weighs the two in context: the disease, the unmet need and the alternatives (18.1), then a structured evaluation (18.2).',
      'Regulators use named, structured methods: the EMA effects table (each favourable and unfavourable effect with its result, uncertainty and importance), FDA\'s Benefit-Risk Framework (analysis of the condition, current options, benefit, risk and risk management), PrOACT-URL (problem, objectives, alternatives, consequences, trade-offs, uncertainty, risk tolerance, linked decisions) and BRAT. The conclusion names the method and weighs effects from the table by name.',
    ] },
    { heading: 'After submission: the PSUSA', paras: [
      'In the EU one assessment (the PSUSA) covers every product with the substance. Counting from the procedure start: the rapporteur\'s preliminary assessment at Day 60, the MAH\'s comments by Day 90, an updated report at Day 105, the PRAC recommendation at Day 120 and, for centrally authorised products, the CHMP opinion at Day 134 (CMDh position for national ones). The outcome is maintenance, variation, suspension or revocation; for a centrally authorised product the Commission decision amends the marketing authorisation, normally within 67 days of the opinion.',
    ] },
  ],
}, {
  id: 'L4', title: 'The DSUR and its regional parts', minutes: 12,
  sections: [
    { heading: 'One report for the development programme', paras: [
      'ICH E2F\'s development safety update report covers all trials of an investigational drug, once a year, from the development international birth date (the first trial authorisation anywhere), and is due 60 days after its data lock point. Once the drug is authorised the sponsor may lock it on the international birth date instead, so that it shares a DLP with the PBRER.',
      'Its core: the inventory of trials, cumulative exposure (subjects on the drug, on comparator, and in trials still blinded), a line listing of the serious adverse reactions of the period, a cumulative tabulation of serious adverse events, significant findings, and an overall safety assessment with the important risks.',
    ] },
    { heading: 'Blinding', paras: [
      'A trial that is still blinded at the DLP is presented blinded: its cases appear without the arm, and its subjects count as "blinded" in the exposure, not as drug or placebo. Cases unblinded for expedited reporting (SUSARs) are the exception.',
    ] },
    { heading: 'The RSI at the start, region by region', paras: [
      'Expectedness in the DSUR is judged against the reference safety information in effect at the start of the reporting period. A new IB edition takes effect region by region, so the US and the EU can use different RSI for the same period: an event added in the edition that the US had already adopted is expected there but can still be unexpected against the EU\'s older RSI.',
    ] },
    { heading: 'The regional parts', paras: [
      'United States: FDA accepts the DSUR in place of the IND annual report (21 CFR 312.33), with its items: enrolment by age, sex and race for each study; the IND safety reports submitted; the subjects who died, with the cause; those who dropped out for an adverse event; the general investigational plan for the coming year; and the changes to the Investigator\'s Brochure.',
      'European Union: the annual safety report of Regulation (EU) 536/2014, Article 43, is a DSUR submitted through CTIS, with the serious adverse reactions assessed against the RSI and the SUSARs they include. India asks for no DSUR; its trials send status reports at the periodicity the permission sets.',
    ] },
  ],
}, {
  id: 'L5', title: 'Running the reporting function', minutes: 14,
  sections: [
    { heading: 'Plan backwards from the due date', paras: [
      'A periodic report is a small project with a fixed end. The team works back from the due date: data extraction after the data lock point, database outputs and exposure, other inputs (literature, signals, trials), a first draft, medical review, revision, QC of every number against its source, sign-off, publishing and submission. A few days of buffer before the deadline absorb a gateway or publishing problem.',
      'Two rules hold whatever the plan: the person who reviews or QCs a draft is not its author, and an EU PSUR is signed off by the EU QPPV, who is responsible for the pharmacovigilance system in the EEA (GVP Module I). Reports that lock on the same day compete for the same people, so the plan also looks at workload and leave.',
    ] },
    { heading: 'Records you can trust: audit trails and electronic signatures', paras: [
      'A validated system keeps a computer-generated, time-stamped audit trail of who created, changed or deleted a record, with the old value kept next to the new one (21 CFR 11.10(e)); EU GMP Annex 11 adds a reason for each change to important data. An entry is never overwritten.',
      'An electronic signature shows the printed name, the date and time and its meaning, such as authorship, review or approval (11.50), and is linked to the record so it cannot be copied to another one (11.70). It uses two components, a user ID and a password, at the first signing in a session and at least one after that (11.200), and repeated failures are detected and reported (11.300).',
    ] },
    { heading: 'Compliance, root causes and CAPA', paras: [
      'The QPPV oversees how many reports go in on time. Each late report needs a root cause (late case processing, a missed date, a review delay, a gateway problem) and a corrective and preventive action with an owner and a due date. When the CAPA is closed, an effectiveness check shows that it worked, for example that the next reports of that kind were on time.',
      'Inspectors ask for this evidence: the approval of a report, what changed after review and why, the on-time rate and the CAPAs behind the misses, who reviews the next report. EU pharmacovigilance inspections grade findings as critical, major or minor.',
    ] },
    { heading: 'More regions, one PBRER', paras: [
      'Japan: during the re-examination period a new drug has periodic safety reports every 6 months for 2 years and then every year, due within 70 days (3 months when the materials from the survey are not in Japanese); a PBRER on the same ingredient can be attached (PMD Act Enforcement Regulations Article 63; MHLW notice of 17 May 2013). Canada: the annual summary report covers the previous 12 months, is prepared every year and is sent only when Health Canada asks (Food and Drug Regulations C.01.018). Brazil: the RPBR follows the dates ANVISA publishes for each substance and is due 70 days after the DLP, or 90 for periods over 12 months (IN 63/2020).',
      'Companies aim to write one PBRER on the IBD cycle and reuse it wherever the dates match. ICH E2C(R1) once let a company bridge a gap with a summary bridging report or an addendum report; E2C(R2) dropped both, and the EU states they will not be accepted (GVP VII.B.3). Where a national date differs, the company writes a stand-alone report or agrees a different date with that authority.',
    ] },
    { heading: 'After submission: questions from regulators', paras: [
      'A submitted report can bring questions: an FDA information request, a request for supplementary information in the PSUSA (generally at day 60, with 30 days to reply), a CDSCO query, a Health Canada request for an annual summary report. The reply answers every question with figures from the same database as the report, says where each figure comes from, is approved by someone other than its author, and goes before the deadline in the letter.',
    ] },
  ],
}]

export const QUESTIONS: Question[] = [
  { id: 'q1', q: 'A product is first approved in the US on 14 March 2023 and in the EU on 20 June 2023. What is its IBD?', options: ['14 March 2023', '20 June 2023', 'The EURD reference date, whatever it is', 'The date of the first trial'], answer: 0, why: 'The IBD is the first approval anywhere.' },
  { id: 'q2', q: 'A PBRER covers 36 months. When is it due?', options: ['90 days after the DLP', '70 days after the DLP', '60 days after the DLP', '30 days after the DLP'], answer: 0, why: '70 days for intervals up to 12 months, 90 days for longer ones.' },
  { id: 'q3', q: 'A drug was approved in the US on 10 July 2026. Which PADERs follow?', options: ['Quarterly to July 2029, then annual', 'Annual from the start', 'Quarterly for 2 years, then 6-monthly', 'Every 6 months for 2 years'], answer: 0, why: '21 CFR 314.80(c)(2): quarterly for 3 years from approval, then annually.' },
  { id: 'q4', q: 'How long after the end of a quarter is a quarterly PADER due?', options: ['30 days', '60 days', '70 days', '15 days'], answer: 0, why: 'Quarterly PADERs are due within 30 days of the end of the quarter; annual ones within 60 days of the anniversary.' },
  { id: 'q5', q: 'The EURD list published on 20 May 2026 changes a substance\'s PSUR frequency. When does the change apply?', options: ['From 20 November 2026', 'At once', 'From the next calendar year', 'After the next PSUSA'], answer: 0, why: 'An amendment to the EURD list takes effect 6 months after publication.' },
  { id: 'q6', q: 'India approved a drug on 18 January 2024. When is the last 6-monthly PSUR period over?', options: ['17 January 2026', '17 July 2025', '17 January 2025', '17 January 2028'], answer: 0, why: '6-monthly for the first 2 years, then annual for 2 more.' },
  { id: 'q7', q: 'How long does a company have to send an India PSUR?', options: ['30 calendar days after the period ends', '60 days', '70 days', '15 days'], answer: 0, why: 'NDCT Rules 2019, Fifth Schedule.' },
  { id: 'q8', q: 'A PBRER interval runs from 14 March 2026 to 13 March 2027. CCDS 3.0 took effect on 3 August 2026 and 4.0 on 15 September 2026. Which CCDS is the reference?', options: ['The one in force on 14 March 2026', 'CCDS 4.0, the current one', 'CCDS 3.0', 'Whichever was in force at the DLP'], answer: 0, why: 'E2C(R2) section 4: the CCDS in force at the start of the interval; later changes are described in their own section.' },
  { id: 'q9', q: 'A US waiver moves the PBRER DLP so that a 3.5-month gap opens after the last PADER. Which fix does FDA not accept?', options: ['Extending the first PBRER back by 3.5 months', 'A one-time PADER for the gap', 'Letting the last PADER overlap the first PBRER', 'Choosing a DLP that leaves no gap'], answer: 0, why: 'The first PBRER may be extended by up to 3 months; a longer gap needs a one-time PADER or an overlap.' },
  { id: 'q10', q: 'What replaces the US IND annual report for a sponsor that writes a DSUR?', options: ['The DSUR, which FDA accepts in its place', 'Nothing: both are always needed', 'The PBRER', 'The EU annual safety report'], answer: 0, why: 'FDA accepts the DSUR to meet 21 CFR 312.33.' },
  { id: 'q11', q: 'Where does an EU annual safety report for a clinical trial go?', options: ['CTIS, in DSUR format', 'The PSUR Repository', 'EudraVigilance as an ICSR', 'Each national authority by email'], answer: 0, why: 'Regulation (EU) 536/2014, Article 43.' },
  { id: 'q12', q: 'Which reference document judges expectedness in a DSUR?', options: ['The RSI in effect at the start of the period, per region', 'The CCDS in force at the DLP', 'The latest IB edition', 'The SmPC only'], answer: 0, why: 'ICH E2F: the RSI in effect at the start of the reporting period.' },
  { id: 'q13', lesson: 'L2', q: '40,000 tablets of 25 mg were sold; the DDD is 15 mg. How many patient-years is that, roughly?', options: ['183', '110', '2,740', '66,667'], answer: 0, why: '40,000 × 25 ÷ 15 = 66,667 patient-days; ÷ 365.25 ≈ 183 patient-years.' },
  { id: 'q14', lesson: 'L2', q: 'The last report\'s cumulative count for a PT was 8 serious; this interval adds 2. The new table says 12. What is wrong?', options: ['Cumulative should be 10', 'Nothing', 'The interval should be 4', 'Cumulative counts are not checked'], answer: 0, why: 'Previous cumulative plus interval must equal the new cumulative.' },
  { id: 'q15', lesson: 'L2', q: 'Which reports go in the PADER index line listing?', options: ['The individual case safety reports not submitted as 15-day Alert reports', 'Only the 15-day Alert reports', 'Every foreign report', 'Only fatal cases'], answer: 0, why: '314.80(c)(2)(ii): the index lists the non-expedited ICSRs submitted with the PADER.' },
  { id: 'q16', lesson: 'L2', q: 'An India PSUR heading had nothing to report this period. What goes there?', options: ['A sentence saying so', 'Nothing: leave it out', 'The previous report\'s text', 'The heading is merged with the next'], answer: 0, why: 'The Fifth Schedule fixes the headings; each one is present, even if it says nothing happened.' },
  { id: 'q17', lesson: 'L2', q: 'Why is a tabulation stored with its query?', options: ['So the numbers can be re-run and checked', 'To make the file smaller', 'Because MedDRA requires it', 'It is not needed'], answer: 0, why: 'Interval, filters and dictionary version let anyone reproduce the table.' },
  { id: 'q18', lesson: 'L3', q: 'A PBRER covers 14 March 2025 to 13 March 2026. CCDS 2.0 took effect on 20 November 2025. Which CCDS is its reference?', options: ['The one in force on 14 March 2025 (1.0), with 2.0 described in section 4', 'CCDS 2.0', 'Whichever is newest when the report is written', 'Both equally'], answer: 0, why: 'E2C(R2) section 4: the CCDS in force at the start of the interval; changes during it are described.' },
  { id: 'q19', lesson: 'L3', q: 'A signal closes during the interval as an important identified risk. What must follow?', options: ['Evaluation in section 16, an RMP update and usually a CCDS and label change', 'Nothing until the next PBRER', 'Only a line in section 15', 'Withdrawal of the product'], answer: 0, why: 'Important risks are listed in the RMP with their measures, and the reference document is updated.' },
  { id: 'q20', lesson: 'L3', q: 'Which method lists each favourable and unfavourable effect with its result, uncertainty and importance?', options: ['The EMA effects table', 'The Naranjo algorithm', 'The Evans criteria', 'MedDRA SMQs'], answer: 0, why: 'The effects table is the backbone of EMA benefit-risk assessment.' },
  { id: 'q21', lesson: 'L3', q: 'A PSUSA starts on 1 June 2026. When is the PRAC recommendation?', options: ['29 September 2026 (Day 120)', '31 July 2026 (Day 60)', '13 October 2026 (Day 134)', '1 December 2026'], answer: 0, why: 'Day 120 after the start.' },
  { id: 'q22', lesson: 'L3', q: 'A case report is published after the DLP but before the PBRER is finalised and bears on the balance. Where does it go?', options: ['Section 14, late-breaking information', 'Section 11, literature', 'Nowhere until the next report', 'The executive summary only'], answer: 0, why: 'E2C(R2) section 14.' },
  { id: 'q23', lesson: 'L3', q: 'What is section 18.1 about?', options: ['The benefit-risk context: the disease, the medical need and the alternatives', 'The list of signals', 'Exposure', 'Non-clinical data'], answer: 0, why: 'E2C(R2) 18.1.' },
  { id: 'q24', lesson: 'L4', q: 'A DIBD is 1 November 2021. When is the DSUR with the DLP of 31 October 2026 due?', options: ['30 December 2026', '30 November 2026', '9 January 2027', '31 January 2027'], answer: 0, why: '60 days after the DLP (E2F).' },
  { id: 'q25', lesson: 'L4', q: 'GLV-12-301 is still blinded at the DLP. How are its 80 dosed subjects shown in the exposure?', options: ['As blinded', 'Two thirds on drug, one third on placebo', 'All on drug', 'Not at all'], answer: 0, why: 'Blinded trials are presented blinded; only unblinded SUSARs are the exception.' },
  { id: 'q26', lesson: 'L4', q: 'IB edition 3 (adding syncope) took effect in the US on 15 October 2025 and in the EU on 12 November 2025. For a period starting 1 November 2025, is a serious related fainting event expected?', options: ['In the US yes, in the EU no', 'Yes in both', 'No in both', 'In the EU yes, in the US no'], answer: 0, why: 'Each region uses the RSI in effect at the start of the period.' },
  { id: 'q27', lesson: 'L4', q: 'Which item belongs to the US part of a DSUR used as the IND annual report?', options: ['The subjects who dropped out because of an adverse event', 'The EURD list entry', 'The PSUR Repository receipt', 'Sales by region'], answer: 0, why: '21 CFR 312.33(b).' },
  { id: 'q28', lesson: 'L4', q: 'How is the EU annual safety report for a trial submitted?', options: ['Through CTIS, in DSUR format', 'Through the PSUR Repository', 'By email to each member state', 'It is not required'], answer: 0, why: 'Regulation (EU) 536/2014, Article 43.' },
  { id: 'q29', lesson: 'L5', q: 'Who should do the QC of a PADER\'s numbers?', options: ['Someone other than the author', 'The author, who knows the data best', 'The QPPV in every case', 'Nobody: the database outputs are validated'], answer: 0, why: 'Independent checking is the point of QC: the author does not review or QC their own draft.' },
  { id: 'q30', lesson: 'L5', q: 'What must an audit trail entry keep when a figure in a report is changed?', options: ['Who, when, the old and the new value (and, for important data, why)', 'Only the new value', 'Only the name of the person', 'Nothing, if the report is still a draft in a validated system'], answer: 0, why: '21 CFR 11.10(e): the change must not obscure what was recorded before; Annex 11 adds the reason.' },
  { id: 'q31', lesson: 'L5', q: 'What does an electronic signature have to show (21 CFR 11.50)?', options: ['The printed name, the date and time, and the meaning of the signature', 'Only a scanned image of the handwritten signature', 'The password used', 'The IP address of the computer'], answer: 0, why: 'Name, date and time, and meaning (authorship, review, approval or responsibility).' },
  { id: 'q32', lesson: 'L5', q: 'A PSUR went in 9 days late. What closes the matter properly?', options: ['A root cause, a CAPA with an owner and due date, and an effectiveness check when it is closed', 'A note in the next PSUR', 'Resubmitting the same PSUR', 'Nothing, if the regulator did not complain'], answer: 0, why: 'Late submissions are deviations: investigate, act, and show the action worked.' },
  { id: 'q33', lesson: 'L5', q: 'How often does Japan want periodic safety reports for a new drug in its first two years?', options: ['Every 6 months', 'Every year', 'Every 3 years', 'Only on request'], answer: 0, why: 'Every 6 months for 2 years, then every year until re-examination ends, each due within 70 days.' },
  { id: 'q34', lesson: 'L5', q: 'When does a company send its Canadian annual summary report to Health Canada?', options: ['When Health Canada asks for it (it is prepared every year)', 'Every year, 70 days after the DLP', 'With every label change', 'Never: it is only for internal use'], answer: 0, why: 'C.01.018: prepared annually; submitted on request, within the period the request letter sets.' },
  { id: 'q35', lesson: 'L5', q: 'A national DLP falls three months after the company\'s IBD-based PBRER. What does the EU not accept?', options: ['The older PBRER plus a summary bridging or addendum report', 'A stand-alone PSUR for the EU dates', 'A PSUR on the EURD list dates', 'Discussing the dates with the authority'], answer: 0, why: 'GVP VII.B.3: bridging and addendum reports from E2C(R1) will not be accepted; each PSUR stands alone.' },
  { id: 'q36', lesson: 'L5', q: 'How are findings graded in an EU pharmacovigilance inspection?', options: ['Critical, major and minor', 'Red, amber and green', 'Level 1 to 5', 'Pass or fail only'], answer: 0, why: 'Critical, major and minor, by their potential effect on patients and public health and the seriousness of the breach.' },
]
