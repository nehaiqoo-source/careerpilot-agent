/* Real tool results for the sample CV, used by the film */
const DATA = {
 "match": {
  "call_it": "Backend Engineer (Python) (JOB-101)",
  "job": {
   "id": "JOB-101",
   "title": "Backend Engineer (Python)",
   "company": "Nimbus Fintech",
   "location": "Bengaluru",
   "salary_lpa": [
    14,
    22
   ]
  },
  "match_score": 90,
  "verdict": "strong match",
  "required_skills": [
   {
    "skill": "python",
    "in_cv": true,
    "evidence": "Backend developer with 4 years of experience building REST APIs in Python and Django for e-commerce and payments."
   },
   {
    "skill": "django",
    "in_cv": true,
    "evidence": "Backend developer with 4 years of experience building REST APIs in Python and Django for e-commerce and payments."
   },
   {
    "skill": "postgresql",
    "in_cv": true,
    "evidence": "- Reduced checkout API latency from 900 ms to 350 ms by adding Redis caching and query indexes in PostgreSQL."
   },
   {
    "skill": "rest api",
    "in_cv": true,
    "evidence": "Backend developer with 4 years of experience building REST APIs in Python and Django for e-commerce and payments."
   },
   {
    "skill": "docker",
    "in_cv": true,
    "evidence": "- Containerised 6 services with Docker and set up GitHub Actions CI."
   }
  ],
  "nice_to_have": [
   {
    "skill": "aws",
    "in_cv": false,
    "evidence": null
   },
   {
    "skill": "redis",
    "in_cv": true,
    "evidence": "- Reduced checkout API latency from 900 ms to 350 ms by adding Redis caching and query indexes in PostgreSQL."
   },
   {
    "skill": "celery",
    "in_cv": false,
    "evidence": null
   }
  ],
  "missing_required": [],
  "experience": {
   "cv_years": 4.0,
   "note": "4.0 yrs meets 2-5 yrs"
  },
  "formula": "70% required skills + 15% nice-to-have + 15% experience fit",
  "fairness": "Scored only on skills and experience evidence. Name, age, gender, college name and photo are ignored."
 },
 "salary": {
  "found": true,
  "role": "backend engineer",
  "location": "Pune",
  "experience_band": "2-4 yrs",
  "years_used": 4.0,
  "p25_lpa": 9.2,
  "median_lpa": 12.9,
  "p75_lpa": 17.5,
  "currency": "INR LPA",
  "location_adjustment": "Pune multiplier 0.92",
  "source": "CareerPilot demo benchmark v1 (illustrative, Dec 2026)",
  "data_warning": "Illustrative demo benchmark, not survey data.",
  "listed_jobs_for_this_role": [
   {
    "id": "JOB-101",
    "title": "Backend Engineer (Python)",
    "company": "Nimbus Fintech",
    "location": "Bengaluru",
    "salary_range_lpa": [
     14,
     22
    ]
   },
   {
    "id": "JOB-112",
    "title": "Software Engineer Intern",
    "company": "Vaani AI Labs",
    "location": "Hyderabad",
    "salary_range_lpa": [
     3,
     5
    ]
   },
   {
    "id": "JOB-113",
    "title": "Java Backend Developer",
    "company": "SecureBank Tech",
    "location": "Chennai",
    "salary_range_lpa": [
     15,
     25
    ]
   }
  ]
 },
 "good_check": {
  "ok": true,
  "invented_numbers": [],
  "invented_skills": [],
  "new_proper_nouns_to_verify": [],
  "placeholders_for_user": [
   "[gateway name]",
   "[X]"
  ],
  "rule": "Never add numbers or skills the user did not provide. Use [placeholders] like [X%] and ask the user to fill them."
 },
 "bad_check": {
  "ok": false,
  "invented_numbers": [
   "300"
  ],
  "invented_skills": [],
  "new_proper_nouns_to_verify": [],
  "placeholders_for_user": [],
  "rule": "Never add numbers or skills the user did not provide. Use [placeholders] like [X%] and ask the user to fill them."
 }
};
