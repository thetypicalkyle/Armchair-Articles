#!/bin/bash
# takes the film out of the log of a run: film.sh log.txt film.mp4
sed -n '/Z FILM-BEGIN/,/Z FILM-END/p' "$1" | grep -v FILM- | sed 's/^[^ ]* //' | base64 -d > "$2"
