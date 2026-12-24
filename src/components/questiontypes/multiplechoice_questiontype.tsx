"use client";

import React, { useCallback, useEffect, useState } from "react";

import {
  fetchMultipleChoiceAnswer,
  saveMultipleChoiceAnswer,
} from "@/actions/answers/multipleChoice";
import { createLogger } from "@/logger/logger";
import { UpdateAnswer } from "@/store/slices/answerSlice";
import { useAppDispatch, useAppSelector } from "@/store/store";

import QuestionTypes, { DefaultQuestionTypeProps } from "./questiontypes";
import { Choice } from "./utils/multiplechoice_choice";
import { AwaitingChild } from "../layout/awaiting";
import { createOptimisticSave } from "@/utils/saveFeedback";

const log = createLogger(
  "components/questiontypes/multiplechoice_questiontype",
);

export interface MultipleChoiceQuestionTypeExtraProps {
  answerid: string | null;
  choices: Choice[];
  minanswers: number;
  maxanswers: number;
  userinput: boolean;
}

interface Choice {
  choiceid: string;
  choicetext: string;
  questionid: string;
}

export type MultipleChoiceQuestionTypeProps =
  MultipleChoiceQuestionTypeExtraProps & DefaultQuestionTypeProps;

const MultipleChoiceQuestionType: React.FC<MultipleChoiceQuestionTypeProps> = ({
  phasename,
  questionid,
  mandatory,
  questiontext,
  questionnote,
  questionorder,
  iseditable,
  choices,
  minanswers,
  maxanswers,
  selectedSection,
  selectedCondChoice,
  questionsuborder,
  applicationid,
}) => {
  const dispatch = useAppDispatch();

  const answer = useAppSelector<string>(
    (state) => (state.answerReducer[questionid]?.answervalue as string) || "",
  );
  const [isLoading, setIsLoading] = useState(true);
  const [optimisticSave] = useState(() => createOptimisticSave(""));

  const updateAnswerState = useCallback(
    (answervalue: string, answerid?: string) => {
      dispatch(
        UpdateAnswer({
          questionid: questionid,
          answervalue: answervalue,
          answerid: answerid || "",
        }),
      );
    },
    [dispatch, questionid],
  );

  useEffect(() => {
    async function loadAnswer() {
      setIsLoading(true);
      try {
        const savedAnswer = await fetchMultipleChoiceAnswer(
          questionid,
          applicationid,
        );
        optimisticSave.setSaved(savedAnswer.selectedchoice);
        updateAnswerState(savedAnswer.selectedchoice, savedAnswer.answerid);
      } catch (error) {
        log.error(JSON.stringify(error));
      } finally {
        setIsLoading(false);
      }
    }
    loadAnswer();
  }, [
    questionid,
    selectedSection,
    selectedCondChoice,
    applicationid,
    updateAnswerState,
    optimisticSave,
  ]);

  const handleSingleChange = (choice: Choice) => {
    if (!iseditable) {
      return;
    }
    const newAnswer = answer === choice.choiceid ? "" : choice.choiceid;
    void optimisticSave.save(newAnswer, updateAnswerState, () =>
      saveMultipleChoiceAnswer(newAnswer, questionid),
    );
  };

  const handleMultiChange = (choice: Choice) => {
    if (!iseditable) {
      return;
    }
    const selectedChoices = answer.split(", ");
    if (!selectedChoices.includes(choice.choiceid)) {
      if (selectedChoices.length + 1 > maxanswers) {
        updateAnswerState(
          selectedChoices
            .filter((selected) => selected !== choice.choiceid)
            .join(", "),
        );
        alert(`Du kannst maximal ${maxanswers} auswählen!`);
        return;
      } /*else if (selectedChoices.length > 0 && selectedChoices.length - 1 < minanswers && mandatory) {
        setSelectedChoices(
          selectedChoices.filter((selected) => selected !== choice.choiceid),
        );
        alert(`Du musst mindestens {minanswers} auswählen!`);
        return;
      }*/
    }
    let newChoices;
    if (selectedChoices.includes(choice.choiceid)) {
      newChoices = selectedChoices.filter(
        (selected) => selected !== choice.choiceid,
      );
    } else {
      newChoices = [...selectedChoices, choice.choiceid].filter(
        (choice) => choice,
      );
    }
    const newAnswer = newChoices.join(", ");
    void optimisticSave.save(newAnswer, updateAnswerState, () =>
      saveMultipleChoiceAnswer(newAnswer, questionid),
    );
  };
  return (
    <QuestionTypes
      applicationid={applicationid}
      phasename={phasename}
      questionid={questionid}
      mandatory={mandatory}
      questiontext={questiontext}
      questionnote={questionnote}
      questionorder={questionorder}
      iseditable={iseditable}
      questionsuborder={questionsuborder}
    >
      <AwaitingChild isLoading={isLoading}>
        <div role="group" aria-labelledby={questionid} className="mt-2">
          {choices.map((choice) => (
            <Choice
              key={choice.choiceid}
              iseditable={iseditable}
              choiceid={choice.choiceid}
              choicetext={choice.choicetext}
              isSelected={
                maxanswers == 1
                  ? answer === choice.choiceid
                  : answer.split(", ").includes(choice.choiceid)
              }
              minanswers={minanswers}
              maxanswers={maxanswers}
              onSingleChange={() => handleSingleChange(choice)}
              onMultiChange={() => handleMultiChange(choice)}
            />
          ))}
        </div>
      </AwaitingChild>
    </QuestionTypes>
  );
};

export default MultipleChoiceQuestionType;
