import hashlib
import http.client
import json
import os
import subprocess
import sys
import urllib.parse
import urllib.request

# Fixed destination. Only the archived paths are sent; no .git directory or checkout credentials.
REPOSITORY = "Codingendless/Codingendless"
PATHS = [
    "package.json",
    "public",
    "scripts/build.mjs",
    "scripts/open-graph.mjs",
    "scripts/preview-api.mjs",
    "scripts/serve-static.mjs",
    "serve-production.mjs",
]
HOST = "codingendless.com"
ENDPOINT = "/.well-known/ucloud-release"


def main():
    env = os.environ
    if env["GITHUB_REF"] != "refs/heads/main" or env["GITHUB_REPOSITORY"].lower() != REPOSITORY.lower():
        raise SystemExit("Only the production repository and main branch can publish.")
    sha = env["GITHUB_SHA"]
    request = urllib.request.Request(
        f"https://api.github.com/repos/{REPOSITORY}/git/ref/heads/main",
        headers={"Authorization": "Bearer " + env["GH_TOKEN"]},
    )
    with urllib.request.urlopen(request, timeout=25) as response:
        if json.load(response)["object"]["sha"] != sha:
            print("A later main commit exists. Skipping this run.")
            return

    archive = subprocess.check_output(["git", "archive", "--format=tar.gz", sha, "--", *PATHS])
    if len(archive) > 32 * 1024 * 1024:
        raise SystemExit("Source archive exceeds 32 MiB; review the deployment paths.")
    digest = hashlib.sha256(archive).hexdigest()
    url = env["ACTIONS_ID_TOKEN_REQUEST_URL"]
    audience = urllib.parse.urlencode({"audience": "ucloud-release:sha256:" + digest})
    token_request = urllib.request.Request(
        url + ("&" if "?" in url else "?") + audience,
        headers={"Authorization": "Bearer " + env["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]},
    )
    with urllib.request.urlopen(token_request, timeout=30) as response:
        token = json.load(response)["value"]
    print("::add-mask::" + token, flush=True)

    # http.client does not forward the bearer token across redirects.
    connection = http.client.HTTPSConnection(HOST, timeout=150)
    try:
        connection.request("POST", ENDPOINT, body=archive, headers={
            "Authorization": "Bearer " + token,
            "Content-Type": "application/gzip",
            "X-Source-SHA256": digest,
        })
        response = connection.getresponse()
        if response.status != 200:
            raise SystemExit(f"Release service rejected the request (HTTP {response.status}).")
        while line := response.readline(256):
            status = line.decode("ascii").strip()
            if status in {"ready", "queued"}:
                print(status, flush=True)
            elif status in {"deployed " + sha, "superseded " + sha}:
                print(status)
                return
            elif status != "working":
                break
        raise SystemExit("Deployment not confirmed. Check the UCloud release journal before retrying.")
    finally:
        connection.close()


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        print("Publish failed:", type(error).__name__, file=sys.stderr)
        sys.exit(1)
