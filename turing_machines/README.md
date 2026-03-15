# Turing Machines
In this project, we demonstrate the power of a turing machine proving ultimately the computability thesis of Turing that anything computable can be comnputed in a Turing machine building up from small examples and finishing nicely with the entire theorem all as a quiz/game that the user progresses through using his/her intelligence.

## Type of Turing Machines
Any Turing mahcine has only ony tape and the tape is inifinite in one direction. Every cell on hte tape must read either . or | and a positive integer would be denoted by a sequence of that many | surrounded by . symbols. Note that successive inputs to a funtion are separated on the tape by a single . and hence the end of the inputs are dentoed by 2 or more . symbols. Every Turing Machine has a set of rules where for each rule, we have tuples $(v_O, v_N, s_N, d)$ where $v_O$ is hte value read by the machine, $V_N$ is the new value written on the cell by hte mcahine, $s_N$ dentoes the new state of the machine and $d$ is the direction of travel for the machine, which can be 0, 1 or -1 indicating no movement, movement to the right and movement to the left respectively.


