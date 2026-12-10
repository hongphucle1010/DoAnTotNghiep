# SQL Acceleration Library for Telephone Company Datasets

Bachelor's thesis project (Computer Science) at Ho Chi Minh City University of Technology (HCMUT).

Querying streaming telecom data directly in a relational database is slow and resource-hungry, especially for existence checks and range aggregations over constantly changing data. This project adds a lightweight in-memory layer in front of the database, built on **Bloom Filters** and **RangeLH (Range Linear Hashing)**, a novel range index. The layer answers membership checks and range aggregations (`count`, `sum`, `avg`, `min`, `max`) much faster than a raw-data scan or a traditional SQL query, and it stays up to date as new records arrive.

## Architecture

The system is split into three independent components, each in its own repository and included here as a Git submodule:

```mermaid
graph TD
    App[BloomFilterApplication<br/>Express + React]
    Driver[BloomFilterDriver<br/>TypeScript SDK]
    Process[BloomFilterProcess<br/>C++17 HTTP service]

    App -->|uses| Driver
    Driver -->|HTTP REST| Process
```

| Component | Description |
|---|---|
| [`BloomFilterProcess`](https://github.com/hongphucle1010/BloomFilterProcess) | Core engine written in C++17 (CMake). Runs as a background service and exposes Bloom Filter and RangeLH operations over an HTTP REST API (port `8080` by default). |
| [`BloomFilterDriver`](https://github.com/hongphucle1010/BloomFilterDriver) | TypeScript client SDK for the process. Provides typed APIs, input validation, request timeouts and cancellation via `AbortSignal`, and a unified `BloomDriverError`. |
| [`BloomFilterApplication`](https://github.com/hongphucle1010/BloomFilterApplication) | Demo web application (Express backend + React frontend) that uses the driver to talk to the process. |

## Repository layout

```
DoAnTotNghiep/
├── BloomFilterProcess/       # Submodule: C++17 core engine
├── BloomFilterDriver/        # Submodule: TypeScript SDK
├── BloomFilterApplication/   # Submodule: demo web app
├── BloomFilterLibraryTest/   # System tests and benchmarks (driver + process)
├── Report/                   # Thesis report (LaTeX)
├── resources/                # Reference documents
├── docker-compose.yml        # Runs the full stack
├── report-compile            # Builds the LaTeX report
└── PROJECT_CONTEXT.md        # Detailed project context (Vietnamese)
```

## Getting started

### Clone

The components are Git submodules, so clone recursively:

```bash
git clone --recurse-submodules git@github.com:hongphucle1010/DoAnTotNghiep.git
```

If you already cloned without submodules:

```bash
git submodule update --init --recursive
```

### Run the full stack with Docker

```bash
docker compose up --build
```

| Service | URL |
|---|---|
| Frontend | http://localhost:4173 |
| Backend | http://localhost:3000 |
| Bloom Filter process | http://localhost:8080 |

## Process HTTP API

### Bloom Filter (`/bloom/*`)

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/bloom/create` | Create a filter: `{ bfName, expectedValues, bloomType: "standard" \| "counting", falsePositiveProbability? }` |
| `POST` | `/bloom/add` | Add a value: `{ bfName, data }` |
| `POST` | `/bloom/add-bulk` | Add many values in one request |
| `GET` | `/bloom/might-contain?bfName=&data=` | Membership check, returns `true` / `false` |
| `POST` | `/bloom/remove` | Remove a value (counting Bloom Filter only): `{ bfName, data }` |

### RangeLH (`/rangelh/*`)

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/rangelh/create` | Create a RangeLH index |
| `POST` | `/rangelh/add` | Add a numeric key |
| `POST` | `/rangelh/add-bulk` | Add many keys in one request |
| `POST` | `/rangelh/remove` | Remove a key |
| `GET` | `/rangelh/point-query?bfName=&key=` | Point query |
| `GET` | `/rangelh/range-query?bfName=&from=&to=` | Range query |
| `GET` | `/rangelh/aggregate?bfName=&from=&to=&op=` | Range aggregation, `op` is one of `count`, `sum`, `avg`, `min`, `max` |

Each filter or index lives in its own namespace, identified by `bfName`. All state is kept in memory, so it is reset when the process restarts.

## Use cases

Both use cases run on a real telecom billing dataset (unit ID, payment ID, customer, address, accrued amount, paid amount, billing month, service type).

1. **Membership query.** Payment IDs are loaded into a Bloom Filter. A lookup checks the filter first: a `false` answer is returned immediately without touching PostgreSQL, and only a `true` answer (possibly a false positive) goes on to the database.
2. **Range aggregation.** Accrued amounts are indexed in RangeLH, and `count` / `sum` / `min` / `max` over a value range are compared, in both speed and result, against `SELECT ... WHERE accrued_amount BETWEEN ...` in PostgreSQL.

## Testing

### Unit tests (C++)

```bash
cd BloomFilterProcess
ctest --test-dir build
```

### System tests

`BloomFilterLibraryTest` builds `BloomFilterProcess`, starts it on `127.0.0.1:8080`, runs the test suites against it through `BloomFilterDriver`, then stops it. Requirements: Node.js, CMake and a C++17 compiler.

```bash
cd BloomFilterLibraryTest
npm install
npm run test:system
```

The covered scenarios (26 cases across Bloom lifecycle, range correctness, input validation and transport robustness) are listed in [`BloomFilterLibraryTest/system-testing-matrix.md`](BloomFilterLibraryTest/system-testing-matrix.md).

### Benchmarks

```bash
cd BloomFilterLibraryTest
npm run bench:db    # PostgreSQL vs. the library (needs Docker for postgres:16-alpine)
npm run bench:ipc   # HTTP round-trip latency to the process
```

Useful environment variables:

| Variable | Default | Description |
|---|---|---|
| `BENCH_N` | `1000000` | Dataset size (`bench:db`) |
| `BENCH_Q` | `BENCH_N` | Number of queries (`bench:db`) |
| `BENCH_SIM_DB_LATENCY_MS` | `0` | Extra simulated database latency (`bench:db`) |
| `BENCH_HTTP_LATENCY_N` | `10000` | Measured requests (`bench:ipc`) |
| `BENCH_HTTP_WARMUP` | `100` | Warmup requests (`bench:ipc`) |
| `BENCH_SKIP_BUILD` | unset | Set to `1` to skip the CMake / npm build step |
| `BENCH_OUTPUT_PATH` | | Custom path for the JSON results |

Results are written to `BloomFilterLibraryTest/.cache/bench-results/` by default.

## Thesis report

The LaTeX source of the report is in `Report/`. Build it with `latexmk` (TeX Live):

```bash
./report-compile          # add "clean" to rebuild from scratch
```

The output PDF is written to `Report/.build/main.pdf`. The same commands are available as VS Code tasks (`report: compile`, `report: compile and open`).

## Authors

- Pham Ba Nhat Khang
- Le Hong Phuc

**Supervisors:** Assoc. Prof. Thoai Nam, Dr. Diep Thanh Dang
