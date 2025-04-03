#!/bin/bash

# Ensure the database directory exists
mkdir -p $(dirname db.json)

# Run the communication test
echo "Starting agent communication test..."
npx ts-node --esm src/tests/agent_communication_test.ts

echo "Test completed."
