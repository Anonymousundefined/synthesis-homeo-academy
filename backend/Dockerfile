FROM mcr.microsoft.com/dotnet/sdk:11.0 AS build
WORKDIR /src

COPY ["src/SynthesisAcademy.Api/SynthesisAcademy.Api.csproj", "src/SynthesisAcademy.Api/"]
COPY ["src/SynthesisAcademy.Application/SynthesisAcademy.Application.csproj", "src/SynthesisAcademy.Application/"]
COPY ["src/SynthesisAcademy.Infrastructure/SynthesisAcademy.Infrastructure.csproj", "src/SynthesisAcademy.Infrastructure/"]
COPY ["src/SynthesisAcademy.Domain/SynthesisAcademy.Domain.csproj", "src/SynthesisAcademy.Domain/"]

RUN dotnet restore "src/SynthesisAcademy.Api/SynthesisAcademy.Api.csproj"

COPY . .
RUN dotnet publish "src/SynthesisAcademy.Api/SynthesisAcademy.Api.csproj" -c Release -o /app/publish /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:11.0 AS final
WORKDIR /app
EXPOSE 8080
ENV ASPNETCORE_URLS=http://0.0.0.0:8080

COPY --from=build /app/publish .
ENTRYPOINT ["dotnet", "SynthesisAcademy.Api.dll"]
