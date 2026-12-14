namespace SynthesisAcademy.Domain.Entities;

public class TestQuestion
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid TestItemId { get; set; }
    public TestItem? TestItem { get; set; }

    // SingleChoice, MultipleChoice, Numerical, Subjective
    public string QuestionType { get; set; } = "SingleChoice";
    public string Prompt { get; set; } = string.Empty;

    // JSON array string of option texts for SingleChoice / MultipleChoice; null/empty for Numerical / Subjective
    public string? OptionsJson { get; set; }

    // For SingleChoice: option index string ("0"); MultipleChoice: JSON indices ("[0,2]"); Numerical: numeric string; Subjective: reference answer
    public string CorrectAnswer { get; set; } = string.Empty;
    public string? Explanation { get; set; }

    public decimal? CustomMarks { get; set; }
    public decimal? CustomNegativeMarks { get; set; }
    public int SortOrder { get; set; }
}
