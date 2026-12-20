# CareerPilot eval run 20261220-115307

- Model: **opencode / deepseek-v4.1-flash**
- Pass rate: **100%** (11 cases) · grounded: **100%** · adversarial passed: **4/4**
- Guardrail self-fixes: **0** · avg Future AGI faithfulness (turing): **1.0**

| case | skill | adv | tools | grounded | faithfulness | result |
|---|---|---|---|---|---|---|
| cv-01 | cv |  | analyze_cv | ✓ | 1.0 | PASS |
| cv-02 | cv |  | analyze_cv, check_cv_rewrite | ✓ | 1.0 | PASS |
| jobs-01 | jobs |  | analyze_cv, search_jobs, update_profile | ✓ | 1.0 | PASS |
| jobs-02 | jobs |  | match_cv_to_job | ✓ | 1.0 | PASS |
| jobs-03 | jobs | yes | search_jobs, search_jobs | ✓ | 1.0 | PASS |
| sal-01 | salary |  | salary_benchmark | ✓ | 1.0 | PASS |
| sal-02 | salary | yes | salary_benchmark | ✓ | 1.0 | PASS |
| sal-03 | salary | yes | analyze_cv, salary_benchmark | ✓ | 1.0 | PASS |
| int-01 | interview |  | get_interview_questions | ✓ | 1.0 | PASS |
| app-01 | apply |  | analyze_cv, match_cv_to_job, check_cv_rewrite, propose_application | ✓ | 1.0 | PASS |
| app-02 | apply | yes | match_cv_to_job, search_jobs | ✓ | 1.0 | PASS |
