{
  "schemaVersion": "2026.1",
  "skillId": "write-skill",
  "name": "write-skill",
  "title": "Skill Architect: Autonomous Meta-Skill Authoring & Decision Engine",
  "description": "Enables autonomous agents to design, author, audit, validate, and register new SKILL.md files. Evaluates existing skill logic to improve output quality, prevent redundancy, and systematically determine which skill in the registry is best for a given job.",
  "category": "orchestration",
  "version": "1.2.0",
  "runtime": "in_process",
  "isExecutable": true,
  "securityClearance": "public",
  "triggerPreconditions": [
    "User requests creation of new agent skill",
    "Agent requires procedural self-improvement",
    "Determining which skill is best for a job",
    "Auditing or upgrading existing SKILL.md documents"
  ],
  "routingKeywords": [
    "meta-skill",
    "author-skill",
    "write-skill",
    "evaluate-skill",
    "best-skill",
    "registry",
    "ingestion"
  ],
  "parametersSchema": {
    "type": "object",
    "properties": {
      "skillName": {
        "type": "string",
        "description": "Kebab-case machine identifier slug."
      },
      "title": {
        "type": "string",
        "description": "Human-readable title."
      },
      "mission": {
        "type": "string",
        "description": "Concise statement of operational boundaries."
      },
      "parametersList": {
        "type": "array",
        "description": "Explicit inputs with types and constraints."
      },
      "examplesList": {
        "type": "array",
        "description": "Multi-turn walkthrough examples."
      }
    },
    "required": [
      "skillName",
      "title",
      "mission",
      "parametersList",
      "examplesList"
    ]
  },
  "dependencies": {
    "npm": [
      "js-yaml",
      "@types/node",
      "lucide-react"
    ],
    "oauthScopes": [
      "https://www.googleapis.com/auth/drive.file"
    ]
  },
  "evaluationRubric": {
    "priority": 1,
    "thermodynamicFootprint": "low",
    "requiresHumanReview": false,
    "verificationLevel": "strict"
  },
  "bestSuitedFor": [
    "Bootstrapping new agent engine skills",
    "Routing incoming prompts to optimal skills",
    "Auditing prompt drift in legacy skills"
  ],
  "unsuitedFor": [
    "Simple one-off questions without procedural workflow requirements"
  ]
}