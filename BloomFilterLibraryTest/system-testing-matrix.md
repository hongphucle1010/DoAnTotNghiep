# System Testing Matrix

This matrix documents the functional system-testing scope used by the report chapter `Evaluation Strategy`.

## Scope

- **Suite A (end-to-end):** `src/library.system.test.ts`
- **Suite B (driver integration/protocol):** `src/driver.integration.system.test.ts`
- **Total cases in client-facing scope:** 26
- **Excluded from this matrix:** benchmark-only utility API checks (bulk sequential-load endpoint), and restart re-create scenario (`requires explicit bloom create again after process restart`)

## Criteria Summary

1. Bloom namespace lifecycle and membership correctness (6)
2. Range operations correctness (6)
3. Input boundary and configuration validation (8)
4. Transport/protocol robustness (6)

## Case Matrix

| ID | Criterion | Technique | Scenario | Expected result | Source test |
|---|---|---|---|---|---|
| ST-01 | Bloom lifecycle | Scenario-based | Create namespace, add value, query membership | Membership transitions false -> true | supports bloom membership lifecycle through library API |
| ST-02 | Bloom lifecycle | Scenario-based | Counting bloom add/remove/query | remove is deterministic (true -> false) | supports deterministic remove when bloomType is counting |
| ST-03 | Bloom lifecycle | EP | Call add/query before create | Process rejects with driver error (404 path) | rejects bloom operations when namespace was not created |
| ST-04 | Bloom lifecycle | EP | Create same namespace twice | Duplicate create is rejected | requires unique create call per bloom namespace |
| ST-05 | Bloom lifecycle | EP | Create with optional falsePositiveProbability | Create + subsequent operations succeed | supports optional falsePositiveProbability configuration |
| ST-06 | Bloom lifecycle | Scenario-based | Create with large expectedValues (~1,000,000) | Create/add/query remain operational | supports large non-default expectedValues (n ~= 1,000,000) |
| ST-07 | Range correctness | Scenario-based | Add range entries, run point + range query | Pointers match expected set | supports range add + point query + range query through library API |
| ST-08 | Range correctness | Scenario-based | Remove non-existing range entry | Existing data remains intact | handles remove of non-existing items without breaking existing data |
| ST-09 | Range correctness | EP | Query outside indexed key space | Empty result lists | returns empty results for point/range queries outside indexed key space |
| ST-10 | Range correctness | Scenario-based | Restart process then query previous range key | In-memory range state reset | clears in-memory range index state after process restart |
| ST-11 | Range correctness | Scenario-based | Multiple range operations in quick succession | Each key returns matching pointer | handles multiple independent operations in quick succession |
| ST-12 | Range correctness | Scenario-based | Same key in two bfName namespaces | No cross-namespace leakage | isolates data by bfName namespace |
| ST-13 | Boundary/config validation | BVA | expectedValues = 1 | Accepted and functional | accepts boundary expectedValues = 1 and still works |
| ST-14 | Boundary/config validation | BVA | expectedValues = 0 and negative | Rejected by driver validation | rejects invalid expectedValues boundaries (0 and negative) |
| ST-15 | Boundary/config validation | BVA | falsePositiveProbability = 1 | Rejected by validation | validates payloads at driver boundary and avoids HTTP calls |
| ST-16 | Boundary/config validation | EP | bloomType=standard with counterBits | Rejected by validation | validates payloads at driver boundary and avoids HTTP calls |
| ST-17 | Boundary/config validation | BVA | bloomType=counting with counterBits=0 | Rejected by validation | validates payloads at driver boundary and avoids HTTP calls |
| ST-18 | Boundary/config validation | EP | addRange with non-integer pointer | Rejected by validation | validates payloads at driver boundary and avoids HTTP calls |
| ST-19 | Boundary/config validation | EP | mightContain with blank bfName | Rejected by validation | validates payloads at driver boundary and avoids HTTP calls |
| ST-20 | Boundary/config validation | EP | Create after already-created + used context | Rejected by driver/process | rejects duplicate create after bloom context is created |
| ST-21 | Transport robustness | Error guessing | Process returns HTTP 500 text body | Surfaced as BloomDriverError(status, body) | wraps non-2xx responses as BloomDriverError with status + body |
| ST-22 | Transport robustness | Robustness | Process responds slower than timeout | Timeout surfaced as BloomDriverError | returns timeout error when process does not answer in time |
| ST-23 | Transport robustness | Robustness | Driver points to unreachable endpoint | BloomDriverError is returned | returns BloomDriverError on unreachable process |
| ST-24 | Transport robustness | Error guessing | pointQuery response contains invalid token | Parser throws BloomDriverError | throws BloomDriverError when pointer list response cannot be parsed |
| ST-25 | Transport robustness | Scenario-based | GET endpoints with special characters | URL encoding/decoding remains correct | supports special characters via driver URL encoding and process decoding |
| ST-26 | Transport robustness | Scenario-based | Full bloom+range operation request flow | Endpoints and payloads match contract | sends expected payload and parses responses for bloom + range operations |

