# Decentralized-UNESCO-Heritage-Audit-Tool# 🌍 Decentralized UNESCO Heritage Audit Tool

Welcome to a revolutionary Web3 solution for preserving global cultural heritage! This project leverages the Stacks blockchain and Clarity smart contracts to create a transparent, tamper-proof auditing system for UNESCO World Heritage Sites. It addresses the real-world problem of centralized audits that can be slow, biased, or vulnerable to manipulation, ensuring compliance with preservation standards through decentralized verification, immutable records, and community-driven oversight.

By tokenizing audit data and enabling on-chain verification, this tool empowers UNESCO officials, preservation experts, and the public to monitor site integrity in real-time, reducing fraud and accelerating compliance reporting.

## ✨ Features

🔍 **Site Registration**: Securely register UNESCO-listed sites with metadata like location, historical significance, and baseline preservation standards.  
📊 **Audit Submission**: Experts submit on-chain audit reports with evidence hashes (e.g., photos, sensor data) and compliance scores.  
✅ **Compliance Verification**: Automated smart contract checks against UNESCO criteria, with multi-party validation to confirm standards adherence.  
🗳️ **Community Voting**: Decentralized stakeholders vote on audit disputes, ensuring democratic resolution.  
📈 **Reporting Dashboard**: Query on-chain data for compliance trends, historical audits, and alerts for at-risk sites.  
🚨 **Alert System**: Trigger notifications for non-compliance, enabling swift interventions.  
🔒 **Access Controls**: Role-based permissions for auditors, verifiers, and viewers using STX-based authentication.  
💰 **Incentive Mechanism**: Reward compliant auditors and sites with tokens for maintaining heritage standards.

This system solves the challenge of ensuring accurate, verifiable preservation audits for over 1,100 UNESCO sites worldwide, promoting transparency and accountability in cultural heritage management.

## 🛠 Architecture Overview

The project is built using Clarity smart contracts on the Stacks blockchain for security and predictability. It involves **8 interconnected smart contracts** to handle the full audit lifecycle:

1. **SiteRegistry**: Manages registration of UNESCO sites, storing details like ID, coordinates, and initial standards.
2. **AuditSubmission**: Allows authorized auditors to submit reports with hashes, timestamps, and scores.
3. **ComplianceChecker**: Automates verification against predefined UNESCO criteria (e.g., structural integrity thresholds).
4. **ValidatorRegistry**: Registers and manages verifiers/experts, tracking their reputation scores.
5. **VotingModule**: Handles decentralized voting on audit validity, with quorum requirements for consensus.
6. **DisputeResolver**: Processes challenges to audits, escalating to voting if needed.
7. **AlertNotifier**: Monitors compliance status and emits events for off-chain alerts (integratable with oracles).
8. **IncentiveDistributor**: Distributes rewards (e.g., custom tokens) based on successful verifications and participation.

These contracts interact via cross-contract calls, ensuring atomic transactions and preventing double-spending or tampering. For example, an audit submission triggers the ComplianceChecker, which may invoke the VotingModule if scores are borderline.

## 🚀 How It Works

**For UNESCO Officials/Site Managers**

- Register a site using `SiteRegistry.register-site` with site details and baseline standards.
- Submit periodic audits via `AuditSubmission.submit-audit`, including evidence hashes (e.g., SHA-256 of documents/images).
- Monitor compliance with `get-site-status` queries and receive alerts from `AlertNotifier` for issues.

**For Auditors and Verifiers**

- Join as a verifier by calling `ValidatorRegistry.register-validator` (requires STX deposit for skin-in-the-game).
- Review and validate audits using `ComplianceChecker.verify-report`, providing on-chain endorsements.
- Participate in votes via `VotingModule.cast-vote` during disputes to resolve compliance questions democratically.

**For the Public/Community**

- Query public data with read-only functions like `get-audit-history` to view transparent reports.
- Stake tokens to vote in `VotingModule` for high-impact sites, earning rewards from `IncentiveDistributor`.
- Verify overall system integrity by checking blockchain explorers for immutable records.

Boom! Audits are now decentralized, verifiable, and incentivized—helping preserve humanity's shared heritage for future generations.

## 📚 Getting Started

1. **Setup Stacks Environment**: Install Clarity tools via the Stacks CLI.
2. **Deploy Contracts**: Use `clarinet deploy` to launch the 8 contracts on a Stacks testnet.
3. **Integrate Frontend**: Build a dApp with React and Stacks.js to interact with contracts (e.g., via Hiro Wallet).
4. **Test Audits**: Simulate submissions and verifications using Clarinet's REPL.

For full code, check the `/contracts` directory. Contributions welcome—let's safeguard our world's treasures! 
