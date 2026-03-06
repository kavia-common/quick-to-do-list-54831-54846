#!/bin/bash
cd /home/kavia/workspace/code-generation/quick-to-do-list-54831-54846/frontend_client
npm run build
EXIT_CODE=$?
if [ $EXIT_CODE -ne 0 ]; then
   exit 1
fi

