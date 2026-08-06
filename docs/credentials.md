---
title: Google Threat Intelligence credentials
description: Documentation for Google Threat Intelligence credentials. Use these credentials to authenticate Google Threat Intelligence in n8n, a workflow automation platform.
contentType: integration
credentialType: googleThreatIntelligenceApi
---

# Google Threat Intelligence credentials

You can use these credentials to authenticate the [Google Threat Intelligence](./google-threat-intelligence.md) node.

## Prerequisites

Create a [VirusTotal](https://www.virustotal.com/) account with Google Threat Intelligence access. Enterprise-only operations (ASM, DTM, Private Scanning, Feed Ingestion, RS Alert) require an Enterprise-tier API key.

## Supported authentication methods

- **API Key**: Used for all operations. Sent as the `x-apikey` header on every request.
- **Project ID**: Not an authentication method by itself — a Google Cloud Project ID required in addition to the API key for **RS Alert** operations only. (ASM's alert/issue operations have their own separate, optional **ASM Project ID** field on the node itself, sent as the `PROJECT-ID` header — this is not the credential's Project ID.)

## Related resources

Refer to the [Google Threat Intelligence API documentation](https://gtidocs.virustotal.com/reference/api-overview) for more information about the service.

## Using API Key

To configure this credential, you'll need a VirusTotal / Google Threat Intelligence API key.

There are two steps to setting up this credential:

1. [Get your API key](#get-your-api-key).
2. [Set up the credential](#set-up-the-credential).

### Get your API key

1. Sign in to your [VirusTotal](https://www.virustotal.com/) account.
2. Open [API Key settings](https://www.virustotal.com/gui/my-apikey).
3. Copy your API key.

> **Enterprise key required for premium endpoints**
>
> ASM, DTM, Private Scanning, Feed Ingestion, and RS Alert operations require an Enterprise API key. A standard/public API key only works with IOC Enrichment, Public Scanning, and Vulnerability operations.

### Set up the credential

Then, in your n8n credential:

1. Enter the **API Key** you copied above.
2. If you'll be using **RS Alert** operations, enter your **Project ID** — your organization's Google Cloud Project ID assigned for Google Threat Intelligence Enterprise APIs. You can find it in the URL when accessing GTI Alerts (`project=projects/your-project-ID`) or from your onboarding materials. Leave this blank for all other resources, including ASM (which has its own separate, optional Project ID field on the node itself).
3. Save the credential.

The credential's connection test calls `GET /ip_addresses/8.8.8.8` against the VirusTotal API to confirm the API key is valid.
