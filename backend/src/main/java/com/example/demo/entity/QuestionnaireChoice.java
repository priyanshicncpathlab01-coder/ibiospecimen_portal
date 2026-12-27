package com.example.demo.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import lombok.AllArgsConstructor;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;

/**
 * One ticked box of a multiple-choice question of the Human Biological Samples Questionnaire
 * (question and choice codes are listed in ProposalOptions).
 */
@Embeddable
@Getter
@NoArgsConstructor
@AllArgsConstructor
@EqualsAndHashCode
public class QuestionnaireChoice {

    @Column(nullable = false, length = 40)
    private String question;

    @Column(nullable = false, length = 40)
    private String choice;
}
