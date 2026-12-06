# Aggregate Report Planner

Plan every periodic safety report a product owes in the US, the EU and India, then (in later
phases) write the PBRER, DSUR, PADER and India PSUR from the product's own data. Everything runs in
the browser; checks are rules, with no AI service.

**Training only.** Products, companies, EURD list entries and dates are fictional; regulation and
guideline names are real.

## Phase 1: set-up and calendar (live)

- **Set-up**: product, birth dates (IBD, US, EU and India approvals, DIBD, IND date), the EURD
  entry, a US waiver to submit the PBRER in place of the PADER (with the gap options when the DLP
  moves), DSUR choices and India trial status reports, and reference documents (CCDS versions and
  RSI editions by region) with their effective dates.
- **EURD list**: a fictional list of 12 substances in the columns of the real one, with amendments
  that apply 6 months after publication.
- **Calendar**: every PADER, PBRER under waiver, EU PSUR, DSUR, EU annual safety report, India PSUR
  and India trial status report in the planning window, as a timeline by region and a month list,
  with the reference version in force at the start of each interval and an `.ics` export of the
  deadlines. Edit any report to see what the checks catch.
- **Rules**: CAL-01 to CAL-08 (missing reports, DLPs off their birth date or EURD entry, gaps and
  overlaps, due dates, periodicity changes, clashes, late or missed submissions) and REF-01 and
  REF-02 (CCDS and RSI version at the start of the interval).
- **Learn**: lesson 1, "Which report, when", with 12 quiz questions.
- **Mission M1**: build a 3-year calendar by hand for Velquora, approved in the US, the EU and India.

Ostrevia is the worked example: approved in the US on 14 March 2023 (the IBD), in the EU on
20 June 2023 and in India on 18 January 2024 (fictional), with CCDS versions from the Labelling
Workbench and IB editions from the Protocol Builder.

## Phase 2: data and the US and India reports (live)

- **Safety data**: Ostrevia's 801 fictional cases (the post-marketing cases the Signal Detection
  Lab screens, with the same IDs, and the HRP-301 serious adverse events), with listedness and
  15-day Alert status judged against the reference documents; interval and cumulative tabulations
  by SOC and PT; special situations; and an exposure calculator (units × strength ÷ DDD) on
  fictional quarterly sales.
- **A database that extends itself**: the cases up to 30 September 2026 are fixed, so the missions'
  answers never move. After that, each time the app opens it adds the cases received up to the end
  of the last full month (and the sales to match), generating each new quarter from its own seed:
  the same date always gives the same cases, and a new quarter never changes an earlier one. No
  redeploy is needed; a report becomes writable once its data lock point and that month have passed.
- **Reports**: PADER (narrative summary and analysis, 15-day Alert analysis, history of actions,
  index line listing) and India PSUR (the twelve Fifth Schedule headings), with live fields, frozen
  table snapshots that keep their query, and export to Word and print/PDF.
- **Rules**: NUM-01 to NUM-07 and CON-01 and CON-02 (cumulative arithmetic, exposure, totals, fatal
  cases, summary numbers, patient-years from the DDD, the PADER index, required sections, dictionary).
- **Learn**: lesson 2, "Tabulations, exposure, the PADER and the India PSUR".
- **Prompts**: template text the writer must replace sits in [square brackets]. A section that still
  holds one is flagged (CON-01, high) and marked "prompt to replace", and a report cannot be marked
  final until every prompt is gone; this applies to every report. "None." counts only in sections
  where nothing happening is a real answer (marked in the editor, such as late-breaking information or
  non-clinical data); placeholders (TBD, TODO, "...") and fragments under 12 characters never count.
- **Missions P1 and P2**: write the last quarterly PADER (both analysis prompts replaced and the labeling change recorded); fix an India PSUR with eight errors.

## Phase 3: the PBRER (live)

- **PBRER builder**: the executive summary, all 20 E2C(R2) sections, and the EU regional appendix
  or the US regional section, for the EU PSURs and the US PBRERs in the calendar.
- **Signals**: a signal register (neutropenia not validated; venous thromboembolism closed as an
  important identified risk on 20 February 2026; myocardial infarction under evaluation), plus
  signals imported from the Signal Detection Lab's `signal-lab/signals` file. Each report shows only
  the signals new, ongoing or closed in its interval.
- **Risks and the RMP**: the safety concerns with their category over time, and an RMP checklist
  (safety specification, pharmacovigilance plan, measures, regulator action) for each risk that
  became important.
- **Trial data, literature and benefits**: subjects exposed by study, the cumulative serious adverse
  event tabulation (6.2), a literature screen for section 11, and the baseline efficacy (VERDANT-1
  and VERDANT-2, as in the Labelling Workbench SmPC).
- **Benefit-risk**: an effects table built from the evidence, with uncertainty and importance, and a
  named method (EMA effects table, FDA Benefit-Risk Framework, PrOACT-URL, BRAT).
- **Hand-offs**: the labelling signal file for the Labelling Workbench and an `aggregate/rsi-change`
  file for the Protocol Builder's IB module.
- **Rules**: REF-01 in the report, REF-03, CON-03 to CON-05, and a CON-01 check for prompts left in
  [square brackets].
- **Learn**: lesson 3, "The PBRER: signals, risks and benefit-risk", including the PSUSA timetable.
- **Missions B1 and B2**: write the benefit-risk section of the March 2026 PSUR; respond to the PRAC
  rapporteur's assessment in the PSUSA that follows.

## Phase 4: the DSUR (live)

- **Two products**: switch between Ostrevia (marketed) and Glyvantra (GLV-12, investigational, type 2
  diabetes; DIBD 1 November 2021, app-made). Each keeps its own project.
- **Development data**: GLV-12-301's subjects, 119 adverse events and disposition from the CSR &
  Narrative Studio's SDTM file (the same cases the other apps hold), with GLV-12-201 and the phase 1
  studies summarised from the Protocol Builder's IB. GLV-12-301 is blinded at the DSUR's DLP and is
  presented blinded.
- **DSUR builder**: all ICH E2F sections, one report for both the US IND annual report (enrolment by
  age, sex and race; IND safety reports; deaths; dropouts for adverse events; investigational plan;
  IB changes) and the EU annual safety report (serious adverse reactions against the EU RSI and the
  SUSARs they include), with the RSI in effect at the start of the period in each region.
- **Rules**: REF-02 by region in the report, REF-03 for RSI changes, CON-06 for the regional parts,
  and the number rules on the DSUR's tabulation, exposure, deaths and dropouts.
- **Learn**: lesson 4, "The DSUR and its regional parts".
- **Mission D1**: fix a DSUR with 15 number mismatches (Glyvantra, 1 November 2025 to 31 October 2026).

## Phase 5: review, sign-off and connections (live)

- **Review and sign-off (REV-01)**: name an author and a reviewer (who must differ), save versions and
  compare them word by word, comment on sections, send for review and sign off. Sign-off needs no high
  findings, a reason for each medium finding, every comment resolved, and the EU QPPV for an EU PSUR.
  A signed-off report is locked until it is reopened.
- **Report file**: each report exports as a sealed file the eCTD Dossier Builder imports into its
  place (US 5.3.6 or 1.13.15, EU 5.3.6) and the pharmolecule hub checks as the "Report its safety every
  period" step of the journey.
- **Hand-offs**: an RSI change goes to the Protocol Builder as a proposal for the IB; a safety
  variation goes to the Variations Classifier for the label change in the US, the EU and India.
- **Certificate**: pass the six missions and the four lesson quizzes and sign off one report to get a
  certificate and a record for the Regulatory Skills Passport (code `ARP-xxxxx-xxxxx`).
- **Classroom** (optional, the only part that uses a server): instructors create a class on the
  shared classroom server and set missions as assignments; students join with a code and send their
  work; the instructor re-scores it in the browser with this app's own scoring, comments, and sees a
  leaderboard.
- **Practice on cases from the other apps** (Safety data tab, free practice, not scored for the
  certificate): load a safety cases file (`csr-studio/safety-cases`) from Pharmacovigilance Detective's
  Trial cases tab, the PV Intake & Triage Console or the CSR & Narrative Studio, or one of the two
  samples (HRP-301, GLV-12-301), and decide for each serious case whether it goes in the DSUR's interval
  line listing of serious adverse reactions and which expedited clock (7 or 15 days) would apply if it
  were unexpected.

## Phase 6: running the reporting function (live)

- **Production plan** (Production tab): every report due in the next 12 months is planned backwards
  from its due date (data extraction after the DLP, database outputs, other inputs, first draft,
  medical review, revision, QC, sign-off, publishing, submission), each step with an owner from a
  fictional safety team with roles and leave. A Gantt chart per report and a weekly workload grid;
  rules TL-01 to TL-09 find a late submission, steps out of order, work before the DLP, the wrong
  signatory (the EU QPPV for an EU PSUR), a reviewer checking their own draft, owners on leave or with
  more than two steps at once, and too little buffer. The DSUR and the EU annual safety report are
  produced once.
- **Audit trail and electronic signatures** (Reports, Review and sign-off): every change to a report
  is recorded with who, when (UTC), the old and new value and, once it is in review, a reason for
  change (21 CFR 11.10(e); EU GMP Annex 11, section 9). Entries are hash-chained, so one changed
  afterwards breaks the chain (AUD-01, which blocks sign-off). Sending for review and signing off take
  an electronic signature with a printed name, date and time and meaning (Authorship, Approval; 11.50),
  linked to the signed content by a hash (11.70), with user ID and password the first time in a
  session and the password after that (11.200), and signing locked after three failures (11.300).
  Signatures show in the printed report and in the report file. A training model: passwords are hashed
  (PBKDF2) and kept in this browser only.
- **Compliance dashboard** (Compliance tab): reports due in a period, on time, late and overdue, the
  on-time rate against a target, by region and by report type. Each late or overdue report takes a
  root cause and a CAPA with an owner, a due date, a status and an effectiveness check; rules CMP-01
  to CMP-05. A practice history makes three past reports go wrong to work on.
- **Cross-report check** (Reports tab): a company QC step comparing PBRERs and DSURs that overlap.
  On a shared DLP (ICH E2F 2.2 allows the DSUR to follow the IBD), the cumulative trial exposure, the
  cumulative serious adverse events from trials and the important risks should agree or the difference
  be explained (rules XR-01 to XR-04). Ostrevia's data hold one on purpose: the PBRER estimates the
  blinded HRP-301 arms from the 3:1 randomisation (E2F 6.1 allows this, with the method stated) while
  the DSUR presents the trial blinded.
- **More regions** (Set-up, optional): Japan's periodic safety reports during re-examination (every
  6 months for 2 years, then annually, due within 70 days, or 3 months when the survey materials are
  not in Japanese; PMD Act Enforcement Regulations Article
  63(3) and the MHLW notice of 17 May 2013), Canada's annual summary report (prepared every year,
  sent only on request; Food and Drug Regulations C.01.018 and Health Canada's guidance), and
  Brazil's RPBR on the ANVISA list's dates (70 or 90 days; RDC 406/2020 and IN 63/2020). They join the
  calendar, the checks, the production plan and the compliance dashboard.
- **Requests from regulators** (Compliance tab): fictional letters about submitted reports, such as an
  FDA information request on a PADER or a DSUR, a PRAC Rapporteur's request for a cumulative review
  during the PSUSA, a CDSCO query on an India PSUR, or a Health Canada request for an annual summary
  report under C.01.018(5). The answers are computed from the same data, so each reply is checked:
  on time, every question answered, each number right, each answer sourced, and approved by someone
  other than its author (RFI-01 to RFI-05).
- **Bridging and addendum reports** (Calendar tab): E2C(R1)'s summary bridging and addendum reports
  are gone from E2C(R2), and the EU does not accept them (GVP VII.B.3). For each regional report
  (Japan, Canada, Brazil, India) the planner shows whether a PBRER already written on the IBD cycle
  covers the same period and can be reused, whether Canada can take two consecutive 6-month reports,
  whether Japan attaches the latest PBRER, or whether a stand-alone report is needed (BRG-02). An EU
  PSUR that calls itself a bridging or addendum report is flagged (BRG-01).
- **Inspection simulation** (Inspection tab): a fictional inspector asks for evidence built from your
  own work: the approval of the last signed-off report, the changes made after it went to review,
  the on-time rate and the CAPA for a late report, the reviewer named in the production plan, the
  reply to a regulator, the next report due. You point to the record; at the closing meeting you see
  which you found and the findings, graded critical, major or minor, with a downloadable inspection
  report.
- **A new product every time** (Missions tab, practice): mission M1 replayed on a generated fictional
  product with random birth dates and regions, its own EURD entry and one or two surprises (a US
  waiver with a gap to bridge, an EURD frequency change, an India extension, Japan, Canada or Brazil),
  scored against the planner's own calendar, with the answer and its reasons on request.
- **What if…?** (Calendar tab): change the birth dates, the EURD frequency or an amendment, the US
  waiver and its gap option, or add Japan, Canada or Brazil on a copy of the project, and see every
  report in the window that moves, appears or disappears, the checks that appear or go away, then
  apply it or discard it.
- **Case chain** (pharmolecule hub, chain.html): the report file now lists the signals the report
  evaluates, so the hub can follow one signal from the PV Intake & Triage Console and the Signal
  Detection Lab, through the signed-off PSUR here, to the Labelling Workbench's label change and the
  eCTD Dossier Builder's dossier.
- **Timed exam** (Missions tab, practice): write a PADER for one quarter (30 minutes) or an India
  PSUR for six months (45 minutes) against the clock, with the key figures empty and "Fill from the
  data" off. Scored on the key figures (60), the sections written (30) and no high number findings
  (10); a late submission is halved.
- **Lesson 5 and a second certificate**: "Running the reporting function" (planning, audit trails and
  e-signatures, CAPA, more regions, bridging reports, questions from regulators) with eight quiz
  questions. A second certificate, "Running the periodic reporting function" (code `ARO-`, its own
  Skills Passport record), asks for the lesson 5 quiz, an inspection closed with 80% of the evidence
  found and no critical or major finding, a root cause and CAPA for every late report, a timed exam on
  time with 80% or more, and a regulator's letter answered on time with no findings. The first
  certificate is unchanged: it still counts lessons 1 to 4.

## Accessibility

Every tab is checked with axe-core (WCAG 2 A and AA rules and best practices) on an emulated iPhone 13,
an emulated Pixel 7 and a desktop browser, with no violations; every control shows a visible focus
outline and can be reached with the keyboard, including the scrollable tables. Not yet tested on a
physical device or with a screen reader.

## Sources

ICH E2C(R2) and E2F; GVP Modules V and VII; GVP Module VII and Directive 2001/83/EC Articles 107b to 107g; the EURD list;
21 CFR 314.80 (including (c)(2)(ii) on PADER content), 600.80 and 312.33; FDA guidance on the PBRER (November 2016); Regulation (EU)
536/2014 Article 43 and the CTCG Q&A on the RSI; NDCT Rules 2019, Fifth Schedule and Third Schedule; 21 CFR Part 11
and EU GMP Annex 11; Japan's PMD Act Enforcement Regulations Article 63 and MHLW notice 0517-2 (2013); Canada's Food
and Drug Regulations C.01.018 and Health Canada's guidance on summary reports; Brazil's RDC 406/2020 and IN 63/2020; EMA's explanatory note to GVP Module VII (Rev. 4, April 2026).

## Develop

```
npm install
npm test
npm run dev
npm run build
```

React, Vite and IndexedDB; project export and import as a file, with `userId` and `classId` on
every saved object. Licensed under Apache-2.0; see LICENSE and NOTICE.

Built by Khan Gulrez Shagufa Fazal Ahmed
