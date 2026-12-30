package com.mentor.platform.run.dto;

/**
 * What the program did.
 *
 * @param compileOutput the compiler's errors; empty when the code compiled
 * @param output        what the program printed
 * @param errorOutput   what the program printed to the error stream, e.g. a stack trace
 * @param exitCode      0 means success
 * @param timedOut      true when the program was stopped because it ran too long
 */
public record RunResult(String compileOutput, String output, String errorOutput, int exitCode, boolean timedOut) {
}
