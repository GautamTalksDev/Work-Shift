# Ethics & Terms of Service

This project is a proof-of-concept of AI orchestration and human-in-the-loop workflows. Use it in ways that respect platform rules and avoid deception.

## Feature-by-feature

| Feature | Status | Notes |
|--------|--------|--------|
| **Slack auto-responder / drafts** | Safe in test workspace | Use a dedicated Slack workspace for demos. Do not use in a real work Slack without disclosure that responses are AI-generated and human-approved. |
| **Approvals before send** | Human-in-the-loop | Designed so a human approves or rejects before any message is sent. No “ghost” posting. |
| **Zoom video presence** | Not included | Simulating video presence (e.g. avatar or deepfake) can violate Zoom’s ToS. This repo does not implement it. |
| **Stripe** | Use test mode in demo | Default to Stripe test mode so no real charges. Do not claim real revenue from live Stripe in a demo without clear disclosure. |
| **Claiming “real” revenue / virality** | Not allowed in demo | Use test mode and “simulated” or “test” framing. Do not imply guaranteed real customers or HN front page. |
| **Social / Twitter / Reddit posting** | Depends on method | If you add posting (e.g. via API or Make.com), comply with each platform’s automation and impersonation policies. Prefer “approve then post” over fully autonomous posting. |
| **Code / repos / deployment** | Real tooling | Generating code and pushing to GitHub / Vercel is real; use test repos and test deployments for demos where appropriate. |

## Principles

- **Disclosure:** In demos, state that AI generates content and humans approve where relevant.  
- **No impersonation:** Do not present AI output as if it were written by a specific human without their consent or clear labeling.  
- **Respect platform ToS:** Slack, Zoom, Stripe, Twitter, Reddit, etc. have rules on automation and misuse; stay within them.  
- **Proof-of-concept:** This project demonstrates orchestration and automation patterns, not a production “set and forget” system for sensitive or high-stakes use without oversight.

## Summary

Use a **test Slack workspace**, **Stripe test mode**, and **honest demo framing**. Do not use the project to deceive others or to violate platform terms. When in doubt, prefer human-in-the-loop and clear disclosure.
