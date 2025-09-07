;; compliance-checker.clar

(define-constant ERR-INVALID-SITE-ID (err u200))
(define-constant ERR-AUDIT-NOT-FOUND (err u201))
(define-constant ERR-INVALID-AUDIT-HASH (err u202))
(define-constant ERR-INVALID-SCORE (err u203))
(define-constant ERR-INVALID-CRITERIA (err u204))
(define-constant ERR-BASELINE-NOT-FOUND (err u205))
(define-constant ERR-THRESHOLD-NOT-MET (err u206))
(define-constant ERR-VALIDATOR-NOT-AUTHORIZED (err u207))
(define-constant ERR-DISPUTE-IN-PROGRESS (err u208))
(define-constant ERR-INVALID-EVIDENCE-HASH (err u209))
(define-constant ERR-SCORE-OUT-OF-RANGE (err u210))
(define-constant ERR-CRITERIA-MISMATCH (err u211))
(define-constant ERR-TIMESTAMP-INVALID (err u212))
(define-constant ERR-SITE-NOT-REGISTERED (err u213))
(define-constant ERR-VERIFICATION-FAILED (err u214))
(define-constant ERR-MAX-AUDITS-EXCEEDED (err u215))
(define-constant ERR-INVALID-COMPLIANCE-THRESHOLD (err u216))
(define-constant ERR-AUDIT-ALREADY-VERIFIED (err u217))
(define-constant ERR-INVALID-AUDITOR-REPUTATION (err u218))
(define-constant ERR-VOTE-NOT-REQUIRED (err u219))
(define-constant ERR-VOTE-REQUIRED (err u220))

(define-data-var next-audit-id uint u0)
(define-data-var max-audits uint u500)
(define-data-var default-threshold uint u80)
(define-data-var authority-contract (optional principal) none)
(define-data-var reputation-threshold uint u50)

(define-map audits
  uint
  {
    site-id: uint,
    audit-hash: (buff 32),
    score: uint,
    criteria: (list 10 uint),
    evidence-hash: (buff 32),
    timestamp: uint,
    auditor: principal,
    verified: bool,
    compliance-status: bool,
    baseline: (list 10 uint)
  }
)

(define-map site-baselines
  uint
  (list 10 uint)
)

(define-map audit-verifications
  uint
  {
    verifier: principal,
    verification-timestamp: uint,
    endorsement: bool
  }
)

(define-map disputes
  uint
  {
    audit-id: uint,
    disputed-by: principal,
    reason: (string-utf8 200),
    status: (string-utf8 20),
    votes-for: uint,
    votes-against: uint
  }
)

(define-read-only (get-audit (id uint))
  (map-get? audits id)
)

(define-read-only (get-site-baseline (site-id uint))
  (map-get? site-baselines site-id)
)

(define-read-only (get-audit-verification (audit-id uint))
  (map-get? audit-verifications audit-id)
)

(define-read-only (get-dispute (audit-id uint))
  (map-get? disputes audit-id)
)

(define-read-only (is-audit-verified (id uint))
  (match (map-get? audits id)
    audit (get verified audit)
    false
  )
)

(define-private (validate-site-id (sid uint))
  (if (> sid u0)
      (ok true)
      ERR-INVALID-SITE-ID)
)

(define-private (validate-audit-hash (h (buff 32)))
  (if (is-eq (len h) u32)
      (ok true)
      ERR-INVALID-AUDIT-HASH)
)

(define-private (validate-score (s uint))
  (if (and (<= s u100) (>= s u0))
      (ok true)
      ERR-SCORE-OUT-OF-RANGE)
)

(define-private (validate-criteria (c (list 10 uint)))
  (if (is-eq (len c) u10)
      (ok true)
      ERR-INVALID-CRITERIA)
)

(define-private (validate-evidence-hash (eh (buff 32)))
  (if (is-eq (len eh) u32)
      (ok true)
      ERR-INVALID-EVIDENCE-HASH)
)

(define-private (validate-timestamp (ts uint))
  (if (>= ts block-height)
      (ok true)
      ERR-TIMESTAMP-INVALID)
)

(define-private (validate-compliance-threshold (thresh uint))
  (if (<= thresh u100)
      (ok true)
      ERR-INVALID-COMPLIANCE-THRESHOLD)
)

(define-private (validate-auditor-reputation (aud principal))
  (if (>= (contract-call? .validator-registry get-reputation aud) (var-get reputation-threshold))
      (ok true)
      ERR-INVALID-AUDITOR-REPUTATION)
)

(define-private (check-criteria-match (audit-score uint) (criteria (list 10 uint)) (baseline (list 10 uint)) (threshold uint))
  (let ((avg-score (/ audit-score u10)))
    (fold
      check-each-crit
      baseline
      {
        score: avg-score,
        threshold: threshold,
        match: true,
        index: u0
      }
    )
  )
  where
  (define-private (check-each-crit (base-val uint) (acc {score: uint, threshold: uint, match: bool, index: uint}))
    (if (or (not (get match acc)) (>= (get index acc) u10))
        acc
        (let ((crit-val (unwrap! (element-at? criteria (get index acc)) {match: false})))
          (if (>= crit-val base-val)
              {score: (get score acc), threshold: (get threshold acc), match: true, index: (+ (get index acc) u1)}
              {score: (get score acc), threshold: (get threshold acc), match: false, index: (+ (get index acc) u1)}
          )
        )
    )
  )
)

(define-private (calculate-compliance (score uint) (threshold uint))
  (if (>= score threshold)
      true
      false
  )
)

(define-public (set-authority-contract (contract-principal principal))
  (begin
    (asserts! (is-none (var-get authority-contract)) ERR-VALIDATOR-NOT-AUTHORIZED)
    (var-set authority-contract (some contract-principal))
    (ok true))
)

(define-public (set-default-threshold (new-thresh uint))
  (begin
    (asserts! (is-some (var-get authority-contract)) ERR-VALIDATOR-NOT-AUTHORIZED)
    (try! (validate-compliance-threshold new-thresh))
    (var-set default-threshold new-thresh)
    (ok true))
)

(define-public (set-reputation-threshold (new-rep uint))
  (begin
    (asserts! (is-some (var-get authority-contract)) ERR-VALIDATOR-NOT-AUTHORIZED)
    (var-set reputation-threshold new-rep)
    (ok true))
)

(define-public (register-site-baseline (site-id uint) (baseline (list 10 uint)))
  (begin
    (try! (validate-site-id site-id))
    (try! (validate-criteria baseline))
    (asserts! (is-some (var-get authority-contract)) ERR-VALIDATOR-NOT-AUTHORIZED)
    (asserts! (is-none (map-get? site-baselines site-id)) ERR-SITE-NOT-REGISTERED)
    (map-set site-baselines site-id baseline)
    (ok true))
)

(define-public (verify-report
  (site-id uint)
  (audit-hash (buff 32))
  (score uint)
  (criteria (list 10 uint))
  (evidence-hash (buff 32)))
  (let (
        (next-id (var-get next-audit-id))
        (current-max (var-get max-audits))
        (baseline (map-get? site-baselines site-id))
        (threshold (var-get default-threshold))
        (auditor-check (contract-call? .validator-registry is-registered-auditor tx-sender))
      )
    (asserts! (< next-id current-max) ERR-MAX-AUDITS-EXCEEDED)
    (try! (validate-site-id site-id))
    (try! (validate-audit-hash audit-hash))
    (try! (validate-score score))
    (try! (validate-criteria criteria))
    (try! (validate-evidence-hash evidence-hash))
    (try! (validate-auditor-reputation tx-sender))
    (asserts! (is-ok auditor-check) ERR-VALIDATOR-NOT-AUTHORIZED)
    (match baseline
      b
        (begin
          (asserts! (is-none (map-get? audits-by-hash audit-hash)) ERR-AUDIT-ALREADY-VERIFIED)
          (let (
                (criteria-match (check-criteria-match score criteria b threshold))
                (match-result (get match criteria-match))
                (compliance (calculate-compliance score threshold))
              )
            (if match-result
                (begin
                  (map-set audits next-id
                    {
                      site-id: site-id,
                      audit-hash: audit-hash,
                      score: score,
                      criteria: criteria,
                      evidence-hash: evidence-hash,
                      timestamp: block-height,
                      auditor: tx-sender,
                      verified: true,
                      compliance-status: compliance,
                      baseline: b
                    })
                  (map-set audits-by-hash audit-hash next-id)
                  (map-set audit-verifications next-id
                    {
                      verifier: tx-sender,
                      verification-timestamp: block-height,
                      endorsement: true
                    })
                  (if (not compliance)
                      (begin
                        (map-set disputes next-id
                          {
                            audit-id: next-id,
                            disputed-by: tx-sender,
                            reason: (string-ascii "Low compliance score"),
                            status: "pending",
                            votes-for: u0,
                            votes-against: u0
                          })
                        (print { event: "dispute-initiated", audit-id: next-id })
                      )
                      (print { event: "audit-verified-compliant", audit-id: next-id })
                  )
                  (var-set next-audit-id (+ next-id u1))
                  (ok next-id)
                )
                ERR-CRITERIA-MISMATCH
            )
          )
        )
      ERR-BASELINE-NOT-FOUND
    )
  )
)

(define-public (endorse-audit (audit-id uint) (endorsement bool))
  (let (
        (audit (map-get? audits audit-id))
        (verifier-check (contract-call? .validator-registry is-registered-verifier tx-sender))
      )
    (asserts! (is-ok verifier-check) ERR-VALIDATOR-NOT-AUTHORIZED)
    (match audit
      a
        (begin
          (asserts! (not (get verified a)) ERR-AUDIT-ALREADY-VERIFIED)
          (map-set audit-verifications audit-id
            {
              verifier: tx-sender,
              verification-timestamp: block-height,
              endorsement: endorsement
            })
          (if endorsement
              (begin
                (map-set audits audit-id
                  {
                    site-id: (get site-id a),
                    audit-hash: (get audit-hash a),
                    score: (get score a),
                    criteria: (get criteria a),
                    evidence-hash: (get evidence-hash a),
                    timestamp: (get timestamp a),
                    auditor: (get auditor a),
                    verified: true,
                    compliance-status: true,
                    baseline: (get baseline a)
                  })
                (print { event: "audit-endorsed", audit-id: audit-id })
              )
              (begin
                (map-set disputes audit-id
                  {
                    audit-id: audit-id,
                    disputed-by: tx-sender,
                    reason: (string-ascii "Endorsement rejected"),
                    status: "disputed",
                    votes-for: u0,
                    votes-against: u1
                  })
                (print { event: "audit-disputed", audit-id: audit-id })
              )
          )
          (ok true)
        )
      ERR-AUDIT-NOT-FOUND
    )
  )
)

(define-public (resolve-dispute (audit-id uint) (resolution bool))
  (let (
        (dispute (map-get? disputes audit-id))
        (audit (map-get? audits audit-id))
        (authority-check (is-some (var-get authority-contract)))
      )
    (asserts! authority-check ERR-VALIDATOR-NOT-AUTHORIZED)
    (match dispute
      d
        (begin
          (match audit
            a
              (begin
                (map-set audits audit-id
                  {
                    site-id: (get site-id a),
                    audit-hash: (get audit-hash a),
                    score: (get score a),
                    criteria: (get criteria a),
                    evidence-hash: (get evidence-hash a),
                    timestamp: (get timestamp a),
                    auditor: (get auditor a),
                    verified: true,
                    compliance-status: resolution,
                    baseline: (get baseline a)
                  })
                (map-set disputes audit-id
                  {
                    audit-id: audit-id,
                    disputed-by: (get disputed-by d),
                    reason: (get reason d),
                    status: (if resolution "resolved-compliant" "resolved-non-compliant"),
                    votes-for: (if resolution (+ (get votes-for d) u1) (get votes-for d)),
                    votes-against: (if (not resolution) (+ (get votes-against d) u1) (get votes-against d))
                  })
                (print { event: "dispute-resolved", audit-id: audit-id, resolution: resolution })
                (ok true)
              )
            ERR-AUDIT-NOT-FOUND
          )
        )
      ERR-DISPUTE-IN-PROGRESS
    )
  )
)

(define-public (get-audit-count)
  (ok (var-get next-audit-id))
)

(define-map audits-by-hash
  (buff 32)
  uint
)

(define-read-only (get-audit-by-hash (h (buff 32)))
  (match (map-get? audits-by-hash h)
    id (map-get? audits id)
    none
  )
)