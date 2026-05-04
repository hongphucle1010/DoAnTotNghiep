# BloomFilterLibraryTest

Standalone system tests for the library target (`BloomFilterDriver` + `BloomFilterProcess`).

## Scenarios

- Driver HTTP contract/integration scenarios (migrated from `BloomFilterDriver`)
- Bloom membership lifecycle via driver API
- Range capability via driver API (add, point query, range query)
- Namespace isolation by `bfName`
- Driver boundary errors (`BloomDriverError`)
- Unreachable process/network failure handling

## Run

```bash
cd BloomFilterLibraryTest
npm install
npm run test:system
```

The test harness builds `BloomFilterProcess` into `BloomFilterLibraryTest/.cache/bloom-process-build`, starts `bloom-ipc` on `127.0.0.1:8080`, runs tests, then stops it.
