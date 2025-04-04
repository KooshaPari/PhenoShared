#!/bin/sh

# Create a backup of the original file
cp src/app/communications/page.tsx src/app/communications/page.tsx.bak

# Use awk to find and replace the specific line
awk '{
  if ($0 ~ /<Message key=\{message\.id\} message=\{message\} \/>/) {
    print "								<Message key={message.id} {...message} />"
  } else {
    print $0
  }
}' src/app/communications/page.tsx.bak > src/app/communications/page.tsx

echo "Fixed Message component usage in page.tsx"
