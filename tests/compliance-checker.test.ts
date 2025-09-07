// compliance-checker.test.ts

import { describe, it, expect, beforeEach } from "vitest";

const ERR_INVALID_SITE_ID = 200;
const ERR_AUDIT_NOT_FOUND = 201;
const ERR_INVALID_AUDIT_HASH = 202;
const ERR_INVALID_SCORE = 203;
const ERR_INVALID_CRITERIA = 204;
const ERR_BASELINE_NOT_FOUND = 205;
const ERR_THRESHOLD_NOT_MET = 206;
const ERR_VALIDATOR_NOT_AUTHORIZED = 207;
const ERR_DISPUTE_IN_PROGRESS = 208;
const ERR_INVALID_EVIDENCE_HASH = 209;
const ERR_SCORE_OUT_OF_RANGE = 210;
const ERR_CRITERIA_MISMATCH = 211;
const ERR_TIMESTAMP_INVALID = 212;
const ERR_SITE_NOT_REGISTERED = 213;
const ERR_VERIFICATION_FAILED = 214;
const ERR_MAX_AUDITS_EXCEEDED = 215;
const ERR_INVALID_COMPLIANCE_THRESHOLD = 216;
const ERR_AUDIT_ALREADY_VERIFIED = 217;
const ERR_INVALID_AUDITOR_REPUTATION = 218;
const ERR_VOTE_NOT_REQUIRED = 219;
const ERR_VOTE_REQUIRED = 220;

type Criteria = number[];

interface Audit {
  siteId: number;
  auditHash: string;
  score: number;
  criteria: Criteria;
  evidenceHash: string;
  timestamp: number;
  auditor: string;
  verified: boolean;
  complianceStatus: boolean;
  baseline: Criteria;
}

interface AuditVerification {
  verifier: string;
  verificationTimestamp: number;
  endorsement: boolean;
}

interface Dispute {
  auditId: number;
  disputedBy: string;
  reason: string;
  status: string;
  votesFor: number;
  votesAgainst: number;
}

class ComplianceCheckerMock {
  state!: {
    nextAuditId: number;
    maxAudits: number;
    defaultThreshold: number;
    audits: Map<number, Audit>;
    siteBaselines: Map<number, Criteria>;
    auditVerifications: Map<number, AuditVerification>;
    disputes: Map<number, Dispute>;
    auditsByHash: Map<string, number>;
  };
  blockHeight = 0;
  caller = "ST1TEST";
  authorityContract: string | null = null;
  reputationThreshold = 50;

  constructor() {
    this.reset();
  }

  reset() {
    this.state = {
      nextAuditId: 0,
      maxAudits: 500,
      defaultThreshold: 80,
      audits: new Map(),
      siteBaselines: new Map(),
      auditVerifications: new Map(),
      disputes: new Map(),
      auditsByHash: new Map(),
    };
    this.blockHeight = 0;
    this.caller = "ST1TEST";
    this.authorityContract = null;
  }

  isRegisteredAuditor(principal: string): { ok: boolean; value: boolean } {
    return { ok: true, value: true };
  }

  getReputation(principal: string): number {
    return 60;
  }

  isRegisteredVerifier(principal: string): { ok: boolean; value: boolean } {
    return { ok: true, value: true };
  }

  registerSiteBaseline(siteId: number, baseline: Criteria): { ok: boolean; value: boolean | number } {
    if (siteId <= 0) return { ok: false, value: ERR_INVALID_SITE_ID };
    if (baseline.length !== 10) return { ok: false, value: ERR_INVALID_CRITERIA };
    if (this.state.siteBaselines.has(siteId)) return { ok: false, value: ERR_SITE_NOT_REGISTERED };
    this.state.siteBaselines.set(siteId, baseline);
    return { ok: true, value: true };
  }

  verifyReport(
    siteId: number,
    auditHash: string,
    score: number,
    criteria: Criteria,
    evidenceHash: string
  ): { ok: boolean; value: number | number } {
    const nextId = this.state.nextAuditId;
    if (nextId >= this.state.maxAudits) return { ok: false, value: ERR_MAX_AUDITS_EXCEEDED };
    if (siteId <= 0) return { ok: false, value: ERR_INVALID_SITE_ID };
    if (auditHash.length !== 64 || !/^[0-9a-fA-F]+$/.test(auditHash)) return { ok: false, value: ERR_INVALID_AUDIT_HASH };
    if (score < 0 || score > 100) return { ok: false, value: ERR_SCORE_OUT_OF_RANGE };
    if (criteria.length !== 10) return { ok: false, value: ERR_INVALID_CRITERIA };
    if (evidenceHash.length !== 64 || !/^[0-9a-fA-F]+$/.test(evidenceHash)) return { ok: false, value: ERR_INVALID_EVIDENCE_HASH };
    if (this.getReputation(this.caller) < this.reputationThreshold) return { ok: false, value: ERR_INVALID_AUDITOR_REPUTATION };
    if (!this.isRegisteredAuditor(this.caller).value) return { ok: false, value: ERR_VALIDATOR_NOT_AUTHORIZED };
    const baseline = this.state.siteBaselines.get(siteId);
    if (!baseline) return { ok: false, value: ERR_BASELINE_NOT_FOUND };
    if (this.state.auditsByHash.has(auditHash)) return { ok: false, value: ERR_AUDIT_ALREADY_VERIFIED };

    const avgScore = Math.floor(score / 10);
    let match = true;
    for (let i = 0; i < 10 && match; i++) {
      if (criteria[i] < baseline[i]) {
        match = false;
      }
    }
    const compliance = score >= this.state.defaultThreshold;

    if (match) {
      const newAudit: Audit = {
        siteId,
        auditHash,
        score,
        criteria,
        evidenceHash,
        timestamp: this.blockHeight,
        auditor: this.caller,
        verified: true,
        complianceStatus: compliance,
        baseline,
      };
      this.state.audits.set(nextId, newAudit);
      this.state.auditsByHash.set(auditHash, nextId);
      this.state.auditVerifications.set(nextId, {
        verifier: this.caller,
        verificationTimestamp: this.blockHeight,
        endorsement: true,
      });
      if (!compliance) {
        this.state.disputes.set(nextId, {
          auditId: nextId,
          disputedBy: this.caller,
          reason: "Low compliance score",
          status: "pending",
          votesFor: 0,
          votesAgainst: 0,
        });
      }
      this.state.nextAuditId++;
      return { ok: true, value: nextId };
    }
    return { ok: false, value: ERR_CRITERIA_MISMATCH };
  }

  endorseAudit(auditId: number, endorsement: boolean): { ok: boolean; value: boolean | number } {
    if (!this.isRegisteredVerifier(this.caller).value) return { ok: false, value: ERR_VALIDATOR_NOT_AUTHORIZED };
    const audit = this.state.audits.get(auditId);
    if (!audit) return { ok: false, value: ERR_AUDIT_NOT_FOUND };
    if (audit.verified) return { ok: false, value: ERR_AUDIT_ALREADY_VERIFIED };
    this.state.auditVerifications.set(auditId, {
      verifier: this.caller,
      verificationTimestamp: this.blockHeight,
      endorsement,
    });
    if (endorsement) {
      const updatedAudit: Audit = { ...audit, verified: true, complianceStatus: true };
      this.state.audits.set(auditId, updatedAudit);
    } else {
      const dispute: Dispute = {
        auditId,
        disputedBy: this.caller,
        reason: "Endorsement rejected",
        status: "disputed",
        votesFor: 0,
        votesAgainst: 1,
      };
      this.state.disputes.set(auditId, dispute);
    }
    return { ok: true, value: true };
  }

  resolveDispute(auditId: number, resolution: boolean): { ok: boolean; value: boolean | number } {
    if (!this.authorityContract) return { ok: false, value: ERR_VALIDATOR_NOT_AUTHORIZED };
    const dispute = this.state.disputes.get(auditId);
    if (!dispute) return { ok: false, value: ERR_DISPUTE_IN_PROGRESS };
    const audit = this.state.audits.get(auditId);
    if (!audit) return { ok: false, value: ERR_AUDIT_NOT_FOUND };
    const updatedAudit: Audit = { ...audit, verified: true, complianceStatus: resolution };
    this.state.audits.set(auditId, updatedAudit);
    const updatedDispute: Dispute = {
      ...dispute,
      status: resolution ? "resolved-compliant" : "resolved-non-compliant",
      votesFor: resolution ? dispute.votesFor + 1 : dispute.votesFor,
      votesAgainst: !resolution ? dispute.votesAgainst + 1 : dispute.votesAgainst,
    };
    this.state.disputes.set(auditId, updatedDispute);
    return { ok: true, value: true };
  }

  getAudit(id: number): { ok: boolean; value: Audit | null } {
    const audit = this.state.audits.get(id);
    return audit ? { ok: true, value: audit } : { ok: false, value: null };
  }

  getSiteBaseline(siteId: number): { ok: boolean; value: Criteria | null } {
    const baseline = this.state.siteBaselines.get(siteId);
    return baseline ? { ok: true, value: baseline } : { ok: false, value: null };
  }
}

describe("ComplianceChecker", () => {
  let contract: ComplianceCheckerMock;

  beforeEach(() => {
    contract = new ComplianceCheckerMock();
  });

  it("registers a site baseline successfully", () => {
    const baseline: Criteria = [70, 75, 80, 85, 90, 85, 80, 75, 70, 65];
    const result = contract.registerSiteBaseline(1, baseline);
    expect(result.ok).toBe(true);
    expect(contract.getSiteBaseline(1).value).toEqual(baseline);
  });

  it("rejects invalid site ID for baseline registration", () => {
    const baseline: Criteria = new Array(10).fill(80);
    const result = contract.registerSiteBaseline(0, baseline);
    expect(result).toEqual({ ok: false, value: ERR_INVALID_SITE_ID });
  });

  it("verifies a compliant report successfully", () => {
    contract.registerSiteBaseline(1, new Array(10).fill(70));
    const result = contract.verifyReport(
      1,
      "a".repeat(64),
      85,
      new Array(10).fill(80),
      "b".repeat(64)
    );
    expect(result.ok).toBe(true);
    expect(contract.getAudit(0).value?.complianceStatus).toBe(true);
  });

  it("rejects verification due to criteria mismatch", () => {
    contract.registerSiteBaseline(1, new Array(10).fill(90));
    const result = contract.verifyReport(
      1,
      "a".repeat(64),
      85,
      new Array(10).fill(80),
      "b".repeat(64)
    );
    expect(result).toEqual({ ok: false, value: ERR_CRITERIA_MISMATCH });
  });

  it("rejects endorsement for already verified audit", () => {
    contract.registerSiteBaseline(1, new Array(10).fill(70));
    contract.verifyReport(1, "a".repeat(64), 85, new Array(10).fill(80), "b".repeat(64));
    contract.endorseAudit(0, true);
    const secondEndorse = contract.endorseAudit(0, true);
    expect(secondEndorse).toEqual({ ok: false, value: ERR_AUDIT_ALREADY_VERIFIED });
  });

  it("resolves a dispute successfully", () => {
    contract.authorityContract = "authority";
    contract.registerSiteBaseline(1, new Array(10).fill(70));
    const verifyResult = contract.verifyReport(1, "a".repeat(64), 75, new Array(10).fill(80), "b".repeat(64));
    const auditId = verifyResult.value as number;
    const resolveResult = contract.resolveDispute(auditId, true);
    expect(resolveResult.ok).toBe(true);
    expect(contract.getAudit(auditId).value?.complianceStatus).toBe(true);
  });

  it("rejects dispute resolution without authority", () => {
    contract.registerSiteBaseline(1, new Array(10).fill(70));
    const verifyResult = contract.verifyReport(1, "a".repeat(64), 75, new Array(10).fill(80), "b".repeat(64));
    const auditId = verifyResult.value as number;
    const resolveResult = contract.resolveDispute(auditId, true);
    expect(resolveResult).toEqual({ ok: false, value: ERR_VALIDATOR_NOT_AUTHORIZED });
  });

  it("rejects invalid score in verification", () => {
    contract.registerSiteBaseline(1, new Array(10).fill(70));
    const result = contract.verifyReport(1, "a".repeat(64), 101, new Array(10).fill(80), "b".repeat(64));
    expect(result).toEqual({ ok: false, value: ERR_SCORE_OUT_OF_RANGE });
  });

  it("rejects audit with low reputation", () => {
    (contract as any).getReputation = () => 40;
    contract.registerSiteBaseline(1, new Array(10).fill(70));
    const result = contract.verifyReport(1, "a".repeat(64), 85, new Array(10).fill(80), "b".repeat(64));
    expect(result).toEqual({ ok: false, value: ERR_INVALID_AUDITOR_REPUTATION });
  });
});