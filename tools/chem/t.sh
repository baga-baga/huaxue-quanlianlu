#!/bin/bash
# bash tools/chem/t.sh [out]   all test files, three at a time; the failing lines go to out (default: a temporary file)
D=$(mktemp -d); O=${1:-$D/t.txt}; cd "$(dirname "$0")/../.."
ls tools/chem/tests/*.json | xargs -P 3 -I{} sh -c 'node tools/chem/run-tests.js {} > '$D'/$(basename {}).txt 2>&1'; cat $D/*.txt > $O; grep -hE "json:" $O; echo "total $(grep -hE '^total' $O | sed 's/total //' | awk -F/ '{a+=$1;b+=$2} END {print a"/"b}')"
