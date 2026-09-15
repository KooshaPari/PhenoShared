#!/usr/bin/env python3
"""Benchmark HuggingFace dataset scanning performance."""
import sys
import os
import time
import logging

# Add parent dir to path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from src.data.adapters.hf_reddit import get_threads_hf

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s [%(levelname)s] %(message)s',
    datefmt='%H:%M:%S'
)

def benchmark_scan(limit=1000, num_workers=16, scan_cap=50000, batch_size=1000):
    """Benchmark scanning performance."""
    print(f"\n{'='*70}")
    print(f"Benchmark: {limit:,} threads | {num_workers} workers | scan cap {scan_cap:,}")
    print(f"Batch size: {batch_size} rows")
    print(f"{'='*70}\n")

    # Set batch size via env
    os.environ["HF_BATCH_SIZE"] = str(batch_size)

    start = time.time()

    threads = get_threads_hf(
        limit=limit,
        max_comments=20,
        target_comments=10,
        strict=False,
        attempts=1,
        scan_cap=scan_cap,
        num_workers=num_workers
    )

    elapsed = time.time() - start

    print(f"\n{'='*70}")
    print("Results:")
    print(f"  Collected: {len(threads):,} threads")
    print(f"  Time: {elapsed:.1f}s")
    print(f"  Throughput: {len(threads)/elapsed:.1f} threads/s")
    print(f"  Est. rows scanned: ~{scan_cap:,}")
    print(f"  Est. scan rate: ~{scan_cap/elapsed:,.0f} rows/s")
    print(f"{'='*70}\n")

    return threads, elapsed


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Benchmark HF scan performance")
    parser.add_argument("--limit", type=int, default=1000, help="Target thread count")
    parser.add_argument("--workers", type=int, default=16, help="Number of workers")
    parser.add_argument("--scan-cap", type=int, default=50000, help="Max rows to scan")
    parser.add_argument("--batch-size", type=int, default=1000, help="Batch size")

    args = parser.parse_args()

    threads, elapsed = benchmark_scan(
        limit=args.limit,
        num_workers=args.workers,
        scan_cap=args.scan_cap,
        batch_size=args.batch_size
    )

    # Show sample
    if threads:
        print("Sample thread:")
        sample = threads[0]
        print(f"  ID: {sample['id']}")
        print(f"  Community: {sample.get('community')}")
        print(f"  Comments: {len(sample.get('comments', []))}")
        if sample.get('comments'):
            print(f"  First comment: {sample['comments'][0]['text'][:60]}...")
