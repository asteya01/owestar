#!/usr/bin/env bash
# One command to set up Owestar's Supabase backend.   Run:  bash supabase/setup.sh
# It asks for things in plain words. No secret ever goes into a file in this project.
set -e
cd "$(dirname "$0")/.."
echo "Owestar + Supabase setup"
echo "1) Make a free project at https://supabase.com/dashboard (New project). Note its 'Project ref' (the letters in its address)."
read -r -p "Project ref: " REF
SB="npx --yes supabase"
$SB login
$SB link --project-ref "$REF"
echo "Creating the tables and the safety rules..."
$SB db push
read -r -p "Add the starter ideas to the suggestions list? [y/N] " SEED
if [[ "$SEED" =~ ^[Yy] ]]; then $SB db query --linked -f supabase/seed.sql 2>/dev/null || echo "(Skip: open supabase/seed.sql in the dashboard's SQL editor and run it.)"; fi
echo "Publishing the delete-account function..."
$SB functions deploy delete-account
echo
echo "Now open Project Settings > API in the dashboard and copy the 'Project URL' and the PUBLIC 'anon' (or 'publishable') key."
read -r -p "Project URL: " URL
read -r -p "Public anon key: " ANON
python3 desk/tools/set_supabase.py "$URL" "$ANON"
echo
echo "Last bits, in the dashboard: Authentication > Providers: switch on Email, Google and Apple (their secrets go there, not here)."
echo "Authentication > URL configuration: add your website address to the allowed redirect list."
echo "Then rebuild the app (see CLAUDE.md, 'Build everything') and upload the new website zip."
