# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- **Initial Release**: n8n community nodes package for Yandex AI Studio integration
- **Yandex AI Studio File Node**: Manage files in Yandex AI Studio Files API
  - Upload files with purpose selection (assistants/fine-tune/vision)
  - Get file metadata by ID
  - Delete files from Files API
  - List all files with optional purpose filtering
  - Pagination support for list operations
- **Yandex AI Studio Vector Store Node**: Comprehensive vector store operations
  - **Vector Store Operations**: Create, update, delete, and list vector stores
  - **Vector Store File Operations**: Add files to vector stores, remove files, list files in stores
  - **File Batch Operations**: Manage batch file uploads, check batch status, cancel batches
  - **Search Operations**: Perform semantic search across vector stores with customizable ranking
- **Yandex Cloud GPT API Credentials**: Secure authentication with API key and folder ID support

