FROM mcr.microsoft.com/dotnet/sdk:9.0 AS build
WORKDIR /src

# Copia os arquivos de projeto e restaura dependências
COPY ["Vaudevilla.Api.csproj", "./"]
RUN dotnet restore "./Vaudevilla.Api.csproj"

# Copia o resto do código e publica a aplicação
COPY . .
RUN dotnet publish "Vaudevilla.Api.csproj" -c Release -o /app/publish /p:UseAppHost=false

# Stage de runtime
FROM mcr.microsoft.com/dotnet/aspnet:9.0 AS final
WORKDIR /app
EXPOSE 8080

COPY --from=build /app/publish .
ENTRYPOINT ["dotnet", "Vaudevilla.Api.dll"]
