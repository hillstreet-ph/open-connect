# Open Connect Docker sandbox validation kit

This Docker Sandbox v2 kit provides Node 24, Bun, and an isolated Python environment for Open Connect's OAuth and migration tests. It needs no API keys for the tests and does not call Supabase or Databricks.

Validate from the repository root with an authenticated Docker Sandbox CLI:

```sh
sbx kit validate ./toolkits/docker-sandbox-validation
```

Publish and launch with your Docker Hub namespace if you choose to run cloud compute:

```sh
sbx kit push ./toolkits/docker-sandbox-validation YOUR_DOCKERHUB_NAMESPACE/open-connect-validation
sbx --cloud run YOUR_DOCKERHUB_NAMESPACE/open-connect-validation
```

Inside the sandbox, use the full commit you want to validate. From the Open Connect checkout, run `bash toolkits/docker-sandbox-validation/validate.sh --build`. For a branch without the kit, copy the script out before checking out the target branch: `cp toolkits/docker-sandbox-validation/validate.sh /tmp/validate.sh`, then `git checkout <branch>`, then `bash /tmp/validate.sh --build`. The script prints the commit SHA and exits on failure. Omit `--build` to run focused validation only.

The kit requires an authorized checkout for this private repository. Keep the credential-bearing MCP gateway URL out of this kit. Docker cloud compute has its own metering. Sandbox output provides independent evidence for reviewers, while GitHub continues to enforce its configured checks and merge rules.

[Docker kits reference](https://docs.docker.com/ai/sandboxes/customize/kits/)
