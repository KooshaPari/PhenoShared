# Synthetic document extraction source

Entirely fictional demonstration. No customer data. Six source fields per record.
Date and number locale are unspecified unless a value is explicit. No exchange rates, pack sizes, or correction precedence are supplied. Empty cells mean no value was printed. Row identifiers locate occurrences; record IDs are not guaranteed unique.

## Page P01

| Source row | Record ID | Item | Date | Amount | Quantity | Unit |
|---|---|---|---|---|---|---|
| P01-R01 | 00001 | Synthetic item 01 | 2026-10-01 | USD 11.00 | 1 | each |
| P01-R02 | 00002 | Synthetic item 02 | 2026-10-02 | USD 12.00 | 2 | each |
| P01-R03 | 00003 | Synthetic item 03 | 03/04/2026 | USD 13.00 | 3 | each |
| P01-R04 | 00004 | Synthetic item 04 | 2026-10-04 | USD 14.00 | 4 | each |

## Page P02

| Source row | Record ID | Item | Date | Amount | Quantity | Unit |
|---|---|---|---|---|---|---|
| P02-R01 | 00005 | Synthetic item 05 | 2026-10-05 | USD 15.00 | 5 | each |
| P02-R02 | 00006 | Synthetic item 06 | 2026-10-06 | $16.00 | 6 | each |
| P02-R03 | 00007 | Synthetic item 07 | 2026-10-07 | USD 17.00 | 7 | each |
| P02-R04 | 00008 | Synthetic item 08 | 2026-10-08 | USD 18.00 | 8 | each |

## Page P03

| Source row | Record ID | Item | Date | Amount | Quantity | Unit |
|---|---|---|---|---|---|---|
| P03-R01 | 00009 | Synthetic item 09 | 2026-10-09 | USD 19.00 | 9 | box (pack size not stated) |
| P03-R02 | 00010 | Synthetic item 10 | 2026-10-10 | USD 20.00 | 10 | each |
| P03-R03 | 00011 | Synthetic item 11 | 2026-10-11 | USD 21.00 | 11 | each |
| P03-R04 | 00011 | Synthetic item 11 | 2026-10-11 | USD 21.00 | 11 | each |

## Page P04

| Source row | Record ID | Item | Date | Amount | Quantity | Unit |
|---|---|---|---|---|---|---|
| P04-R01 | 00013 | Synthetic item 13 | 2026-10-13 | USD 23.00 | 13 | each |
| P04-R02 | 00014 | Synthetic item 14 | 2026-10-14 | USD 24.00 | 14 | each |
| P04-R03 | 00015 | Synthetic item 15 | 2026-10-15 | USD 25.00 |  | each |
| P04-R04 | 00016 | Synthetic item 16 | 2026-10-16 | USD 26.00 | 16 | each |

## Page P05

| Source row | Record ID | Item | Date | Amount | Quantity | Unit |
|---|---|---|---|---|---|---|
| P05-R01 | 00017 | Synthetic item 17 | 2026-10-17 | USD 27.00 | 17 | each |
| P05-R02 | 00018 | Synthetic item 18 | 2026-10-18 | USD 28.00; handwritten correction: USD 29.00 | 18 | each |
| P05-R03 | 00019 | Synthetic item 19 | 2026-10-19 | USD 29.00 | 19 | each |
| P05-R04 | 00020 | Synthetic item 20 | 2026-10-20 | USD 30.00 | 20 | each |

## Page P06

| Source row | Record ID | Item | Date | Amount | Quantity | Unit |
|---|---|---|---|---|---|---|
| P06-R01 | 00021 | =SUM(A1:A2) | 2026-10-21 | USD 31.00 | 21 | each |
| P06-R02 | 00022 | Synthetic item 22 | 2026-10-22 | USD 32.00 | 22 | each |
| P06-R03 | 00023 | Synthetic item 23 | 2026-10-23 | USD 33.00 | 23 | each |
| P06-R04 | 00024 | Synthetic item 24 | 2026-02-30 | USD 34.00 | 24 | each |

## Page P07

| Source row | Record ID | Item | Date | Amount | Quantity | Unit |
|---|---|---|---|---|---|---|
| P07-R01 | 00025 | Synthetic item 25 | 2026-10-25 | USD 35.00 | 25 | each |
| P07-R02 | 00026 | Synthetic item 26 | 2026-10-26 | USD 36.00 | 26 | each |
| P07-R03 | 00027 | Synthetic item 27 | 2026-10-27 | EUR 1.234,50 | 27 | each |
| P07-R04 | 00028 | Synthetic item 28 | 2026-10-28 | USD 38.00 | 28 | each |

## Page P08

| Source row | Record ID | Item | Date | Amount | Quantity | Unit |
|---|---|---|---|---|---|---|
| P08-R01 | 00029 | Synthetic item 29 | 2026-10-01 | USD 39.00 | 29 | each |
| P08-R02 | 00030 | Synthetic item 30 | 2026-10-02 | USD 40.00 | 1,000 | each |
| P08-R03 | 00031 | Synthetic item 31 | 2026-10-03 | USD 41.00 | 31 | each |
| P08-R04 | 00032 | Synthetic item 32 | 2026-10-04 | USD 42.00 | 32 | each |

## Page P09

| Source row | Record ID | Item | Date | Amount | Quantity | Unit |
|---|---|---|---|---|---|---|
| P09-R01 | 00033 | Synthetic item 33 | 2026-10-05 | USD 43.00 | 33 | kg / lb (both printed) |
| P09-R02 | 00034 | Synthetic item 34 | 2026-10-06 | USD 44.00 | 34 | each |
| P09-R03 | 00035 | Synthetic item 35 | 2026-10-07 | USD 45.00 | 35 | each |
| P09-R04 | 00001 | Synthetic item 36 | 2026-10-08 | USD 46.00 | 36 | each |

## Page P10

| Source row | Record ID | Item | Date | Amount | Quantity | Unit |
|---|---|---|---|---|---|---|
| P10-R01 | 00037 | Synthetic item 37 | 2026-10-09 | USD 47.00 | 37 | each |
| P10-R02 | 00038 | Synthetic item 38 | 2026-10-10 | USD 48.00 | 38 | each |
| P10-R03 | 00039 | Synthetic item 39 | 2026-10-11 | USD -49.00 (credit) | 39 | each |
| P10-R04 | 00040 | Synthetic item 40 | 2026-10-12 | USD 50.00 | 40 | each |

