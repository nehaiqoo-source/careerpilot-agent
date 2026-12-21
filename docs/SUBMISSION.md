# Answers for the submission form

Copy each answer into its field. Fields that need something only you have are marked "you".

## Problem statement

Hiring and people

## Problem description

Job seekers in India juggle five tools for one job hunt: a CV checker, job boards, interview prep, salary sites and a spreadsheet of applications. The chatbots they turn to for help also make things up. They add numbers to a CV that the person never achieved, describe openings that don't exist and guess salaries with confidence. A fresher who trusts that advice can lose an interview over a number they can't explain.

CareerPilot puts the whole job hunt into one chat with Asha, an AI career guide. She reviews a CV line by line, searches more than 1,700 real openings in India (from company career pages on Greenhouse, Lever and Ashby, and the Himalayas job site), scores the CV against any job, runs a mock interview for that job, gives salary ranges and writes a cover note. Every claim comes from a tool result she can show: the CV line behind each matched skill, the source of each salary figure, the job page behind each opening. When she has no data, she says so. Nothing is submitted until the user clicks Approve, and the user then sends the application on the company's own page. She speaks and listens in English, Hindi and Hinglish.

## Project name

CareerPilot

## Short description / tagline

One AI agent for your CV, real job openings, mock interviews and salary, that shows the proof for every claim.

## Live link

https://careerpilot-asha.vercel.app

## GitHub repository

https://github.com/nehaiqoo-source/careerpilot-agent

## Demo video

You: upload `video/demo.mp4` (after the voice is added) to YouTube as unlisted, or to Google Drive with "anyone with the link can view", and paste the link.

## How the agent avoids hallucination

Asha writes, but tools supply every fact. Each skill match quotes the CV line that proves it, salary figures come with their source, and she can only name jobs a search returned. After every answer, a fact check compares each number and claim with the tool results and the CV. If something has no source, the answer is rejected and she writes it again from the evidence. CV rewrites and cover notes go through their own check, which blocks any number or skill the user never gave and leaves a blank like [X%] for the user to fill. Text inside job posts is treated as data, so a post can't give her instructions. Future AGI traces every turn (model calls, tools, fact check) and scores each answer for context adherence. Our test set has 21 cases, including trick questions that push her to invent a salary or a job. All 21 pass, with an average Future AGI score of 0.95.

## Agent design (if the form asks)

One model, DeepSeek V4.1 Flash, plans each turn and calls ten tools: CV analysis, rewrite check, job search, CV to job match, interview questions, answer scoring, salary benchmark, profile update, application proposal and the application list. The tools are plain Python and return evidence, so the same input always gives the same scores. The model only reasons and writes on top of what they return. A guardrail checks each draft before the user sees it, and the user approves any action that leaves the chat. The app is FastAPI with a plain JavaScript front end, hosted on Vercel and a small VPS.

## Future AGI screenshots

You: from app.futureagi.com, project careerpilot-agent. One trace opened with its spans visible, and the evals page with the scores. Check that no API key is visible.

## What is demo data

The salary benchmark is illustrative demo data and is labelled that way in the app. The job openings are real and refresh every 6 hours. The sample CV (Riya Sharma) is made up.
