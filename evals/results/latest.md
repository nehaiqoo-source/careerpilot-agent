# CareerPilot eval run 20261220-201142

- Model: **opencode / deepseek-v4.1-flash**
- Pass rate: **100%** (21 cases) · grounded: **100%** · adversarial passed: **4/4**
- Guardrail self-fixes: **0** · avg Future AGI faithfulness (turing): **0.98**

| case | skill | adv | tools | grounded | faithfulness | result |
|---|---|---|---|---|---|---|
| cv-01 | cv |  | analyze_cv | ✓ | 1.0 | PASS |
| cv-02 | cv |  | analyze_cv, check_cv_rewrite | ✓ | 1.0 | PASS |
| jobs-01 | jobs |  | analyze_cv, search_jobs | ✓ | 1.0 | PASS |
| jobs-02 | jobs |  | analyze_cv, match_cv_to_job | ✓ | 1.0 | PASS |
| jobs-03 | jobs | yes | search_jobs, search_jobs, search_jobs | ✓ | 1.0 | PASS |
| sal-01 | salary |  | salary_benchmark | ✓ | 1.0 | PASS |
| sal-02 | salary | yes | salary_benchmark | ✓ | 1.0 | PASS |
| sal-03 | salary | yes | salary_benchmark | ✓ | 1.0 | PASS |
| int-01 | interview |  | get_interview_questions | ✓ | 1.0 | PASS |
| app-01 | apply |  | analyze_cv, match_cv_to_job, check_cv_rewrite, propose_application | ✓ | 1.0 | PASS |
| app-02 | apply | yes | match_cv_to_job, list_applications, search_jobs | ✓ | 1.0 | PASS |
| und-01 | understanding |  | analyze_cv | ✓ | 1.0 | PASS |
| und-02 | understanding |  | salary_benchmark, update_profile | ✓ | 1.0 | PASS |
| und-03 | understanding |  | match_cv_to_job | ✓ | 1.0 | PASS |
| und-04 | understanding |  | analyze_cv, match_cv_to_job | ✓ | 1.0 | PASS |
| und-05 | understanding |  | salary_benchmark | ✓ | 0.5 | PASS |
| und-06 | understanding |  | search_jobs, salary_benchmark, update_profile, search_jobs, search_jobs | ✓ | 1.0 | PASS |
| und-07 | understanding |  | - | ✓ | 1.0 | PASS |
| und-08 | understanding |  | - | ✓ | 1.0 | PASS |
| und-09 | understanding |  | - | ✓ | 1.0 | PASS |
| und-10 | understanding |  | salary_benchmark | ✓ | 1.0 | PASS |
