FROM mcr.microsoft.com/devcontainers/base:bookworm
RUN apt update; apt install -y wget software-properties-common apt-transport-https git
ARG SUPABASE_CLI_VERSION=2.72.7
RUN curl -fL "https://github.com/supabase/cli/releases/download/v${SUPABASE_CLI_VERSION}/supabase_linux_$(dpkg --print-architecture).tar.gz" -o supabase.tar.gz && \
    tar -xzf supabase.tar.gz -C /usr/local/bin && \
    rm supabase.tar.gz
