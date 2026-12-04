#!/usr/bin/env python3
"""Serve the gallery with model MIME types, including STL on macOS."""

import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class ModelGalleryHandler(SimpleHTTPRequestHandler):
    # macOS otherwise treats .stl as a certificate trust list.
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".stl": "model/stl",
        ".glb": "model/gltf-binary",
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("port", type=int, nargs="?", default=8080)
    parser.add_argument("--bind", default="127.0.0.1")
    args = parser.parse_args()
    handler = partial(ModelGalleryHandler, directory=str(Path(__file__).resolve().parent))
    with ThreadingHTTPServer((args.bind, args.port), handler) as server:
        print(f"Model gallery: http://{args.bind}:{server.server_port}/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
