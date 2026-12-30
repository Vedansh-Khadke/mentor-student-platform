package com.mentor.platform.run.dto;

/**
 * What the program did.
 *
 * @param compileOutput messages from the compiler (errors and warnings)
 * @param output        what the program printed
 * @param errorOutput   what the program printed to the error stream, e.g. a stack trace
 * @param exitCode      0 means success
 * @param signal        set when the program was stopped, e.g. "Killed" after running too long
 */
public record RunResult(String compileOutput, String output, String errorOutput, int exitCode, String signal) {
}
